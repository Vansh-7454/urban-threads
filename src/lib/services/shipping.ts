import "server-only";
import crypto from "node:crypto";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import {
  getShiprocketEnv,
  getShiprocketWebhookSecret,
  isMongoConfigured,
  isShiprocketConfigured,
} from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import {
  notifyOrderShippingUpdated,
  notifyOrderStatusChanged,
} from "@/lib/notifications/dispatcher";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import { awardLoyaltyPointsForDeliveredOrder } from "@/lib/services/loyalty";
import { recordPlatformError } from "@/lib/services/reliability";
import {
  buildStoreScopedFilter,
  resolveAdminStoreScope,
} from "@/lib/services/stores";
import {
  createShiprocketOrderAndLabel,
  fetchShiprocketTracking,
} from "@/lib/shipping/shiprocket";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  createProviderShipmentSchema,
  orderNumberParamSchema,
} from "@/lib/validators/order";
import {
  ORDER_STATUS_LABELS,
  isAllowedOrderStatusTransition,
  serializeAdminOrder,
  type OrderDocument,
  type OrderShippingHistoryEvent,
  type OrderStatus,
  type SerializedAdminOrder,
} from "@/types/order";
import type { PublicUser } from "@/types/auth";

export interface ShippingProviderSummary {
  providerConfigured: boolean;
  providerName: "Shiprocket" | "Manual Courier";
  pickupLocation: string | null;
  webhookConfigured: boolean;
}

export function getShippingProviderSummary(): ShippingProviderSummary {
  const configured = isShiprocketConfigured();
  const env = getShiprocketEnv();
  return {
    providerConfigured: configured,
    providerName: configured ? "Shiprocket" : "Manual Courier",
    pickupLocation: env?.pickupLocation ?? null,
    webhookConfigured: Boolean(getShiprocketWebhookSecret()),
  };
}

function mapProviderStatusToOrderStatus(rawStatus: string | null): OrderStatus | null {
  if (!rawStatus) return null;
  const s = rawStatus.trim().toUpperCase();
  if (s.includes("DELIVERED")) return "DELIVERED";
  if (s.includes("OUT FOR DELIVERY") || s.includes("OUT_FOR_DELIVERY")) {
    return "OUT_FOR_DELIVERY";
  }
  if (
    s.includes("PICKED UP") ||
    s.includes("SHIPPED") ||
    s.includes("IN TRANSIT") ||
    s.includes("DISPATCHED") ||
    s.includes("REACHED")
  ) {
    return "SHIPPED";
  }
  if (s.includes("READY TO SHIP") || s.includes("AWB") || s.includes("PICKUP")) {
    return "PACKED";
  }
  return null;
}

function mergeShippingHistory(
  existing: OrderShippingHistoryEvent[] | undefined,
  incoming: OrderShippingHistoryEvent[],
): OrderShippingHistoryEvent[] {
  const merged = [...(existing ?? [])];
  const seen = new Set(
    merged.map(
      (ev) =>
        `${ev.status}::${ev.activity}::${Math.floor(ev.timestamp.getTime() / 1000)}`,
    ),
  );

  for (const ev of incoming) {
    const key = `${ev.status}::${ev.activity}::${Math.floor(ev.timestamp.getTime() / 1000)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(ev);
    }
  }

  merged.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  return merged.slice(0, 40);
}

export async function createOrderShipmentViaProvider(
  adminUser: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown = {},
): Promise<SerializedAdminOrder> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const numParse = orderNumberParamSchema.safeParse(rawOrderNumber);
  if (!numParse.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid order number.", 400);
  }

  const bodyParsed = createProviderShipmentSchema.safeParse(
    sanitizeNoSqlPayload(rawInput ?? {}),
  );
  if (!bodyParsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      bodyParsed.error.issues[0]?.message ?? "Invalid parcel dimensions.",
      400,
      formatZodErrors(bodyParsed.error),
    );
  }

  if (!isShiprocketConfigured()) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Shiprocket API credentials are not configured in .env.local. Use Manual Courier & Tracking on this order instead.",
      503,
    );
  }

  const store = await resolveAdminStoreScope(adminUser);
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber: numParse.data }],
  } as Filter<OrderDocument>);
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  if (
    existing.orderStatus === "CANCELLED" ||
    existing.orderStatus === "DELIVERED"
  ) {
    throw new ServiceError(
      "CONFLICT",
      `Cannot create a shipment for an order that is already ${ORDER_STATUS_LABELS[existing.orderStatus]}.`,
      409,
    );
  }

  if (existing.shippingInfo.shipmentId) {
    throw new ServiceError(
      "CONFLICT",
      `A Shiprocket shipment (#${existing.shippingInfo.shipmentId}) already exists for order ${existing.orderNumber}.`,
      409,
    );
  }

  // Call external provider before mutating DB so failures never corrupt order records
  let created;
  try {
    created = await createShiprocketOrderAndLabel(
      existing,
      bodyParsed.data,
    );
  } catch (err) {
    void recordPlatformError({
      storeId: existing.storeId ?? store._id,
      source: "shipping",
      severity: "error",
      operation: "CREATE_SHIPROCKET_SHIPMENT",
      message: err instanceof Error ? err.message : "Shiprocket shipment failed",
      retryable: false,
      retryPayload: { orderNumber: existing.orderNumber },
    });
    throw err;
  }

  void recordAuditLog({
    storeId: existing.storeId ?? store._id,
    storeName: store.name,
    actor: adminUser,
    action: "ORDER_SHIPPING_UPDATED",
    resourceType: "order",
    resourceId: existing.orderNumber,
    summary: `Created Shiprocket shipment #${created.shipmentId} for ${existing.orderNumber}`,
    metadata: { shipmentId: created.shipmentId, awbCode: created.awbCode },
  });

  const now = new Date();
  const initialEvent: OrderShippingHistoryEvent = {
    status: created.awbCode ? "AWB_ASSIGNED" : "SHIPMENT_CREATED",
    location: null,
    activity: created.awbCode
      ? `Shiprocket shipment ${created.shipmentId} assigned AWB ${created.awbCode}`
      : `Shiprocket shipment ${created.shipmentId} created`,
    timestamp: now,
  };

  const nextStatus: OrderStatus =
    existing.orderStatus === "PLACED" ||
    existing.orderStatus === "CONFIRMED" ||
    existing.orderStatus === "PROCESSING"
      ? "PACKED"
      : existing.orderStatus;

  const setFields: Record<string, unknown> = {
    "shippingInfo.provider": "shiprocket",
    "shippingInfo.shiprocketOrderId": created.shiprocketOrderId,
    "shippingInfo.shipmentId": created.shipmentId,
    "shippingInfo.awbCode": created.awbCode,
    "shippingInfo.courierName":
      created.courierName ?? existing.shippingInfo.courierName,
    "shippingInfo.trackingNumber":
      created.awbCode ?? existing.shippingInfo.trackingNumber,
    "shippingInfo.trackingUrl":
      created.trackingUrl ?? existing.shippingInfo.trackingUrl,
    "shippingInfo.labelUrl": created.labelUrl,
    "shippingInfo.currentCheckpoint": initialEvent.activity,
    "shippingInfo.lastSyncedAt": now,
    "shippingInfo.shippingHistory": mergeShippingHistory(
      existing.shippingInfo.shippingHistory,
      [initialEvent],
    ),
    updatedAt: now,
  };

  const pushFields: Record<string, unknown> = {
    internalNotes: {
      id: new ObjectId().toHexString(),
      note: `Shiprocket shipment #${created.shipmentId} created by ${adminUser.fullName}${created.awbCode ? ` (AWB ${created.awbCode})` : ""}.`,
      authorId: adminUser.id,
      authorName: adminUser.fullName,
      createdAt: now,
    },
  };

  if (nextStatus !== existing.orderStatus) {
    setFields.orderStatus = nextStatus;
    pushFields.statusHistory = {
      status: nextStatus,
      timestamp: now,
      updatedByRole: "admin",
      updatedById: adminUser.id,
      updatedByName: adminUser.fullName,
      note: "Shipment registered with courier partner",
    };
  }

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    { $set: setFields, $push: pushFields },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const serialized = serializeAdminOrder(updated);
  if (created.awbCode || created.courierName) {
    void notifyOrderShippingUpdated({ order: serialized });
  }
  return serialized;
}

export async function syncOrderCourierTracking(
  adminUser: PublicUser,
  rawOrderNumber: string,
): Promise<SerializedAdminOrder> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const numParse = orderNumberParamSchema.safeParse(rawOrderNumber);
  if (!numParse.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid order number.", 400);
  }

  if (!isShiprocketConfigured()) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Shiprocket integration is not configured. Update courier tracking manually.",
      503,
    );
  }

  const store = await resolveAdminStoreScope(adminUser);
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber: numParse.data }],
  } as Filter<OrderDocument>);
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  let tracking;
  try {
    tracking = await fetchShiprocketTracking({
      shipmentId: existing.shippingInfo.shipmentId,
      awbCode:
        existing.shippingInfo.awbCode ?? existing.shippingInfo.trackingNumber,
    });
  } catch (err) {
    void recordPlatformError({
      storeId: existing.storeId ?? store._id,
      source: "shipping",
      severity: "warn",
      operation: "SYNC_SHIPROCKET_TRACKING",
      message: err instanceof Error ? err.message : "Shiprocket tracking sync failed",
      retryable: true,
      retryKey: `shiprocket-sync:${existing.orderNumber}`,
      retryPayload: { orderNumber: existing.orderNumber },
    });
    throw err;
  }

  const now = new Date();
  const mappedStatus = mapProviderStatusToOrderStatus(tracking.currentStatus);
  const shouldAdvanceStatus = Boolean(
    mappedStatus &&
      mappedStatus !== existing.orderStatus &&
      isAllowedOrderStatusTransition(existing.orderStatus, mappedStatus),
  );

  const mergedHistory = mergeShippingHistory(
    existing.shippingInfo.shippingHistory,
    tracking.events,
  );

  const setFields: Record<string, unknown> = {
    "shippingInfo.provider": "shiprocket",
    "shippingInfo.courierName":
      tracking.courierName ?? existing.shippingInfo.courierName,
    "shippingInfo.awbCode": tracking.awbCode ?? existing.shippingInfo.awbCode,
    "shippingInfo.trackingNumber":
      tracking.awbCode ?? existing.shippingInfo.trackingNumber,
    "shippingInfo.trackingUrl":
      tracking.trackingUrl ?? existing.shippingInfo.trackingUrl,
    "shippingInfo.estimatedDeliveryDate":
      tracking.estimatedDeliveryDate ??
      existing.shippingInfo.estimatedDeliveryDate,
    "shippingInfo.currentCheckpoint":
      tracking.currentStatus ??
      mergedHistory[0]?.activity ??
      existing.shippingInfo.currentCheckpoint ??
      null,
    "shippingInfo.lastSyncedAt": now,
    "shippingInfo.shippingHistory": mergedHistory,
    updatedAt: now,
  };

  const pushFields: Record<string, unknown> = {};
  if (shouldAdvanceStatus && mappedStatus) {
    setFields.orderStatus = mappedStatus;
    if (mappedStatus === "SHIPPED" && !existing.shippingInfo.shippedAt) {
      setFields["shippingInfo.shippedAt"] = now;
    }
    if (mappedStatus === "DELIVERED" && !existing.shippingInfo.deliveredAt) {
      setFields["shippingInfo.deliveredAt"] = now;
    }
    pushFields.statusHistory = {
      status: mappedStatus,
      timestamp: now,
      updatedByRole: "system",
      updatedById: adminUser.id,
      updatedByName: "Shiprocket Tracking Sync",
      note: tracking.currentStatus
        ? `Courier checkpoint: ${tracking.currentStatus}`
        : `Updated to ${ORDER_STATUS_LABELS[mappedStatus]}`,
    };
  }

  const updateDoc: Record<string, unknown> = { $set: setFields };
  if (Object.keys(pushFields).length > 0) {
    updateDoc.$push = pushFields;
  }

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    updateDoc,
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const serialized = serializeAdminOrder(updated);
  if (shouldAdvanceStatus && mappedStatus) {
    void notifyOrderStatusChanged({
      order: serialized,
      previousStatus: existing.orderStatus,
      newStatus: mappedStatus,
      note: tracking.currentStatus,
      updatedByName: "Shiprocket Courier Sync",
    });

    if (mappedStatus === "DELIVERED") {
      void awardLoyaltyPointsForDeliveredOrder({
        userId: updated.userId,
        orderNumber: updated.orderNumber,
        eligibleAmountInr: Math.max(0, updated.totalAmount - updated.shippingCharge),
      });
    }
  } else if (
    tracking.awbCode &&
    tracking.awbCode !== existing.shippingInfo.trackingNumber
  ) {
    void notifyOrderShippingUpdated({ order: serialized });
  }

  return serialized;
}

function verifyWebhookSignature(
  rawBody: string,
  headerValue: string | null,
  secret: string,
): boolean {
  if (!headerValue) return false;
  const candidate = headerValue.trim();

  // Direct API token comparison (Shiprocket `x-api-key`)
  const directA = Buffer.from(candidate);
  const directB = Buffer.from(secret);
  if (directA.length === directB.length && crypto.timingSafeEqual(directA, directB)) {
    return true;
  }

  // HMAC-SHA256 hex digest comparison (`x-shiprocket-signature`)
  const expectedHmac = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const hmacA = Buffer.from(candidate.toLowerCase());
  const hmacB = Buffer.from(expectedHmac);
  return hmacA.length === hmacB.length && crypto.timingSafeEqual(hmacA, hmacB);
}

export async function processShiprocketWebhook(params: {
  rawBody: string;
  apiKeyHeader: string | null;
  hmacSignatureHeader: string | null;
}): Promise<{ matched: boolean; orderNumber: string | null }> {
  const secret = getShiprocketWebhookSecret();
  if (!secret) {
    throw new ServiceError(
      "BAD_REQUEST",
      "SHIPROCKET_WEBHOOK_SECRET is not configured on this server.",
      503,
    );
  }

  const valid =
    verifyWebhookSignature(params.rawBody, params.apiKeyHeader, secret) ||
    verifyWebhookSignature(params.rawBody, params.hmacSignatureHeader, secret);

  if (!valid) {
    throw new ServiceError("UNAUTHORIZED", "Invalid webhook signature.", 401);
  }

  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  let parsedPayload: Record<string, unknown>;
  try {
    parsedPayload = JSON.parse(params.rawBody) as Record<string, unknown>;
  } catch {
    throw new ServiceError("VALIDATION_ERROR", "Malformed webhook JSON body.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(parsedPayload) as Record<string, unknown>;
  const awb = sanitized.awb ? String(sanitized.awb).trim() : null;
  const shipmentId = sanitized.shipment_id
    ? String(sanitized.shipment_id).trim()
    : null;
  const orderIdRef = sanitized.order_id
    ? String(sanitized.order_id).trim().toUpperCase()
    : null;
  const currentStatus = sanitized.current_status
    ? String(sanitized.current_status).trim()
    : null;
  const courierName = sanitized.courier_name
    ? String(sanitized.courier_name).trim()
    : null;

  if (!awb && !shipmentId && !orderIdRef) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Webhook payload missing awb, shipment_id, and order_id.",
      400,
    );
  }

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const orMatchers: Array<Record<string, unknown>> = [];
  if (shipmentId) orMatchers.push({ "shippingInfo.shipmentId": shipmentId });
  if (awb) {
    orMatchers.push({ "shippingInfo.awbCode": awb });
    orMatchers.push({ "shippingInfo.trackingNumber": awb });
  }
  if (orderIdRef) orMatchers.push({ orderNumber: orderIdRef });

  const existing = await ordersCol.findOne({ $or: orMatchers });
  if (!existing) {
    return { matched: false, orderNumber: null };
  }

  const now = new Date();
  const scans = Array.isArray(sanitized.scans)
    ? (sanitized.scans as Array<Record<string, unknown>>)
    : [];

  const incomingEvents: OrderShippingHistoryEvent[] = scans
    .map((sc) => ({
      status: String(sc["sr-status-label"] ?? sc.activity ?? currentStatus ?? "UPDATE").trim(),
      location: sc.location ? String(sc.location).trim() : null,
      activity: String(sc.activity ?? currentStatus ?? "Courier scan").trim(),
      timestamp:
        sc.date && !Number.isNaN(Date.parse(String(sc.date)))
          ? new Date(String(sc.date))
          : now,
    }))
    .slice(0, 25);

  if (incomingEvents.length === 0 && currentStatus) {
    incomingEvents.push({
      status: currentStatus,
      location: null,
      activity: `Courier status: ${currentStatus}`,
      timestamp: now,
    });
  }

  const mappedStatus = mapProviderStatusToOrderStatus(currentStatus);
  const shouldAdvanceStatus = Boolean(
    mappedStatus &&
      mappedStatus !== existing.orderStatus &&
      isAllowedOrderStatusTransition(existing.orderStatus, mappedStatus),
  );

  const setFields: Record<string, unknown> = {
    "shippingInfo.provider": "shiprocket",
    ...(awb ? { "shippingInfo.awbCode": awb, "shippingInfo.trackingNumber": awb } : {}),
    ...(courierName ? { "shippingInfo.courierName": courierName } : {}),
    ...(currentStatus ? { "shippingInfo.currentCheckpoint": currentStatus } : {}),
    "shippingInfo.lastSyncedAt": now,
    "shippingInfo.shippingHistory": mergeShippingHistory(
      existing.shippingInfo.shippingHistory,
      incomingEvents,
    ),
    updatedAt: now,
  };

  const pushFields: Record<string, unknown> = {};
  if (shouldAdvanceStatus && mappedStatus) {
    setFields.orderStatus = mappedStatus;
    if (mappedStatus === "SHIPPED" && !existing.shippingInfo.shippedAt) {
      setFields["shippingInfo.shippedAt"] = now;
    }
    if (mappedStatus === "DELIVERED" && !existing.shippingInfo.deliveredAt) {
      setFields["shippingInfo.deliveredAt"] = now;
    }
    pushFields.statusHistory = {
      status: mappedStatus,
      timestamp: now,
      updatedByRole: "system",
      updatedById: "webhook:shiprocket",
      updatedByName: "Shiprocket Webhook",
      note: currentStatus
        ? `Courier checkpoint: ${currentStatus}`
        : `Updated to ${ORDER_STATUS_LABELS[mappedStatus]}`,
    };
  }

  const updateDoc: Record<string, unknown> = { $set: setFields };
  if (Object.keys(pushFields).length > 0) {
    updateDoc.$push = pushFields;
  }

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    updateDoc,
    { returnDocument: "after" },
  );

  if (updated && shouldAdvanceStatus && mappedStatus) {
    const serialized = serializeAdminOrder(updated);
    void notifyOrderStatusChanged({
      order: serialized,
      previousStatus: existing.orderStatus,
      newStatus: mappedStatus,
      note: currentStatus,
      updatedByName: "Shiprocket Webhook",
    });

    if (mappedStatus === "DELIVERED") {
      void awardLoyaltyPointsForDeliveredOrder({
        userId: updated.userId,
        orderNumber: updated.orderNumber,
        eligibleAmountInr: Math.max(0, updated.totalAmount - updated.shippingCharge),
      });
    }
  }

  return { matched: true, orderNumber: existing.orderNumber };
}
