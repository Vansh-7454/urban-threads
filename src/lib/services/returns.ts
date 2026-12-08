import "server-only";
import crypto from "node:crypto";
import { MongoServerError, ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { getAppUrl, isMongoConfigured } from "@/config/env";
import { ensurePhase11Indexes } from "@/lib/db/indexes";
import { sendAndRecordEmail } from "@/lib/email/provider";
import { buildReturnStatusEmailTemplate } from "@/lib/email/templates/return-status";
import { getCollection } from "@/lib/mongodb";
import { emitCustomerNotification } from "@/lib/notifications/customer-notifications";
import { emitAdminNotification } from "@/lib/services/admin-notifications";
import { ServiceError } from "@/lib/services/errors";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  adminUpdateReturnSchema,
  submitReturnRequestSchema,
} from "@/lib/validators/phase11";
import type { PublicUser } from "@/types/auth";
import type { OrderDocument } from "@/types/order";
import {
  RETURN_STATUS_LABELS,
  serializeReturnRequest,
  type ReturnDocument,
  type ReturnLineItem,
  type ReturnRefundStatus,
  type ReturnStatus,
  type SerializedReturnRequest,
} from "@/types/phase11";

const RETURN_WINDOW_DAYS = 14;

const ALLOWED_RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> =
  {
    REQUESTED: ["APPROVED", "REJECTED", "CLOSED"],
    APPROVED: ["ITEM_RECEIVED", "REPLACEMENT_DISPATCHED", "REJECTED", "CLOSED"],
    ITEM_RECEIVED: [
      "REFUND_INITIATED",
      "REFUND_RECORDED",
      "REPLACEMENT_DISPATCHED",
      "CLOSED",
    ],
    REFUND_INITIATED: ["REFUND_RECORDED", "CLOSED"],
    REFUND_RECORDED: ["CLOSED"],
    REPLACEMENT_DISPATCHED: ["CLOSED"],
    REJECTED: ["CLOSED"],
    CLOSED: [],
  };

function generateReturnNumber(now: Date): string {
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `RET-${y}${m}${d}-${rand}`;
}

export async function listCustomerReturns(
  userIdHex: string,
  orderNumberFilter?: string,
): Promise<SerializedReturnRequest[]> {
  if (!isMongoConfigured() || !ObjectId.isValid(userIdHex)) return [];
  await ensurePhase11Indexes();
  const col = await getCollection<ReturnDocument>(COLLECTIONS.RETURNS);
  const filter: Filter<ReturnDocument> = { userId: new ObjectId(userIdHex) };
  if (orderNumberFilter) {
    filter.orderNumber = orderNumberFilter.trim().toUpperCase();
  }
  const docs = await col.find(filter).sort({ createdAt: -1 }).limit(50).toArray();
  return docs.map(serializeReturnRequest);
}

export async function listAdminReturns(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  returns: SerializedReturnRequest[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(50, Math.max(1, params?.limit ?? 20));
  if (!isMongoConfigured()) {
    return {
      returns: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  await ensurePhase11Indexes();
  const col = await getCollection<ReturnDocument>(COLLECTIONS.RETURNS);
  const filter: Filter<ReturnDocument> = {};
  if (params?.status && params.status !== "ALL") {
    filter.status = params.status as ReturnStatus;
  }

  const total = await col.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);

  const docs = await col
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((safePage - 1) * limit)
    .limit(limit)
    .toArray();

  return {
    returns: docs.map(serializeReturnRequest),
    pagination: { page: safePage, limit, total, totalPages },
  };
}

export async function submitCustomerReturnRequest(
  user: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown,
): Promise<SerializedReturnRequest> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Return requests require MongoDB configuration.",
      503,
    );
  }

  const orderNumber = rawOrderNumber.trim().toUpperCase();
  if (!/^UT-[A-Z0-9-]+$/i.test(orderNumber)) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid order number.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = submitReturnRequestSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid return request payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const [ordersCol, returnsCol] = await Promise.all([
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
    getCollection<ReturnDocument>(COLLECTIONS.RETURNS),
  ]);

  const userId = new ObjectId(user.id);
  const order = await ordersCol.findOne({ orderNumber, userId });
  if (!order) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  if (order.orderStatus !== "DELIVERED") {
    throw new ServiceError(
      "BAD_REQUEST",
      "Return or replacement requests can only be submitted after order delivery.",
      400,
    );
  }

  const deliveredDate = order.shippingInfo.deliveredAt ?? order.updatedAt;
  const ageDays =
    (Date.now() - deliveredDate.getTime()) / (24 * 60 * 60 * 1000);
  if (ageDays > RETURN_WINDOW_DAYS) {
    throw new ServiceError(
      "BAD_REQUEST",
      `The ${RETURN_WINDOW_DAYS}-day return/replacement window for this order has expired.`,
      400,
    );
  }

  // Check remaining eligible quantities against non-rejected existing return requests
  const existingReturns = await returnsCol
    .find({
      orderId: order._id,
      status: { $ne: "REJECTED" },
    })
    .toArray();

  const claimedQtyByLineKey = new Map<string, number>();
  let previouslyClaimedRefund = 0;
  for (const ret of existingReturns) {
    previouslyClaimedRefund += ret.requestedAmount;
    for (const line of ret.items) {
      const key = `${line.productId.toHexString()}::${line.selectedSize}::${line.selectedColor}`;
      claimedQtyByLineKey.set(
        key,
        (claimedQtyByLineKey.get(key) ?? 0) + line.quantity,
      );
    }
  }

  const returnItems: ReturnLineItem[] = [];
  let lineSubtotal = 0;

  for (const reqItem of parsed.data.items) {
    const matchedOrderItem = order.items.find(
      (oi) =>
        oi.productId.toHexString() === reqItem.productId &&
        oi.selectedSize === reqItem.selectedSize &&
        oi.selectedColor === reqItem.selectedColor,
    );

    if (!matchedOrderItem) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "One or more selected items were not found in this order.",
        400,
      );
    }

    const lineKey = `${reqItem.productId}::${reqItem.selectedSize}::${reqItem.selectedColor}`;
    const alreadyClaimed = claimedQtyByLineKey.get(lineKey) ?? 0;
    const remaining = matchedOrderItem.quantity - alreadyClaimed;

    if (reqItem.quantity > remaining) {
      throw new ServiceError(
        "BAD_REQUEST",
        `Only ${Math.max(0, remaining)} unit(s) of ${matchedOrderItem.productName} (${reqItem.selectedSize}) remain eligible for return/replacement.`,
        400,
      );
    }

    claimedQtyByLineKey.set(lineKey, alreadyClaimed + reqItem.quantity);
    lineSubtotal += matchedOrderItem.unitPrice * reqItem.quantity;

    returnItems.push({
      productId: matchedOrderItem.productId,
      variantSku: matchedOrderItem.variantSku,
      productName: matchedOrderItem.productName,
      productSlug: matchedOrderItem.productSlug,
      productImage: matchedOrderItem.productImage,
      selectedSize: matchedOrderItem.selectedSize,
      selectedColor: matchedOrderItem.selectedColor,
      quantity: reqItem.quantity,
      unitPrice: matchedOrderItem.unitPrice,
    });
  }

  // Cap refund amount strictly to actual paid merchandise amount minus prior claims
  const maxRemainingPaidMerchandise = Math.max(
    0,
    order.totalAmount - order.shippingCharge - previouslyClaimedRefund,
  );
  const requestedAmount =
    parsed.data.requestType === "REPLACEMENT"
      ? 0
      : Math.min(Math.round(lineSubtotal), Math.round(maxRemainingPaidMerchandise));

  const now = new Date();
  const initialRefundStatus: ReturnRefundStatus =
    parsed.data.requestType === "REPLACEMENT"
      ? "REPLACEMENT_PENDING"
      : "PENDING_MANUAL_REFUND";

  let createdDoc: ReturnDocument | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const returnNumber = generateReturnNumber(now);
    const candidate: ReturnDocument = {
      _id: new ObjectId(),
      returnNumber,
      orderId: order._id,
      orderNumber: order.orderNumber,
      userId,
      customerSnapshot: order.customerSnapshot,
      requestType: parsed.data.requestType,
      reasonCategory: parsed.data.reasonCategory,
      reasonDetails: parsed.data.reasonDetails,
      items: returnItems,
      requestedAmount,
      status: "REQUESTED",
      refundStatus: initialRefundStatus,
      refundMethodNote: null,
      adminNotes: null,
      timeline: [
        {
          status: "REQUESTED",
          timestamp: now,
          actorRole: "customer",
          actorName: user.fullName,
          note: `${parsed.data.requestType === "REPLACEMENT" ? "Replacement" : "Return"} requested: ${parsed.data.reasonDetails}`,
        },
      ],
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await returnsCol.insertOne(candidate);
      createdDoc = candidate;
      break;
    } catch (err) {
      if (err instanceof MongoServerError && err.code === 11000 && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  if (!createdDoc) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Failed to create return request. Please try again.",
      500,
    );
  }

  void emitAdminNotification({
    type: "RETURN_REQUESTED",
    title: `New ${createdDoc.requestType === "REPLACEMENT" ? "Replacement" : "Return"} Request ${createdDoc.returnNumber}`,
    message: `${user.fullName} requested a ${createdDoc.requestType.toLowerCase()} for order ${order.orderNumber}.`,
    href: "/admin/returns",
    dedupeKey: `admin-return-requested:${createdDoc.returnNumber}`,
  });

  void emitCustomerNotification({
    userIdHex: user.id,
    type: "RETURN_UPDATE",
    title: `Request ${createdDoc.returnNumber} Received`,
    message: `Your ${createdDoc.requestType.toLowerCase()} request for order ${order.orderNumber} is pending studio review.`,
    href: "/account/returns",
    orderNumber: order.orderNumber,
    dedupeKey: `customer-return-created:${createdDoc.returnNumber}`,
  });

  return serializeReturnRequest(createdDoc);
}

export async function adminUpdateReturnRequest(
  adminUser: PublicUser,
  rawId: string,
  rawInput: unknown,
): Promise<SerializedReturnRequest> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Return moderation requires MongoDB configuration.",
      503,
    );
  }

  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid return request ID.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = adminUpdateReturnSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid return update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<ReturnDocument>(COLLECTIONS.RETURNS);
  const existing = await col.findOne({ _id: new ObjectId(idCheck.data) });
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Return request not found.", 404);
  }

  const data = parsed.data;
  if (data.status !== existing.status) {
    const allowed = ALLOWED_RETURN_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(data.status)) {
      throw new ServiceError(
        "CONFLICT",
        `Cannot transition return from ${RETURN_STATUS_LABELS[existing.status]} to ${RETURN_STATUS_LABELS[data.status]}.`,
        409,
      );
    }
  }

  // Determine honest COD/manual refund status
  let nextRefundStatus: ReturnRefundStatus =
    data.refundStatus ?? existing.refundStatus;

  if (data.status === "REJECTED") {
    nextRefundStatus = "NOT_APPLICABLE";
  } else if (data.status === "REFUND_INITIATED") {
    if (existing.requestType !== "RETURN") {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Refund statuses only apply to Return requests, not Replacements.",
        400,
      );
    }
    nextRefundStatus = "PENDING_MANUAL_REFUND";
  } else if (data.status === "REFUND_RECORDED") {
    if (existing.requestType !== "RETURN") {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Manual refund settlement only applies to Return requests.",
        400,
      );
    }
    if (!data.refundMethodNote && !existing.refundMethodNote) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Enter the manual UPI/Bank refund reference note before marking a refund recorded.",
        400,
      );
    }
    nextRefundStatus = "MANUAL_REFUND_RECORDED";
  } else if (data.status === "REPLACEMENT_DISPATCHED") {
    nextRefundStatus = "REPLACEMENT_FULFILLED";
  } else if (data.status === "CLOSED" && existing.status !== "REJECTED") {
    nextRefundStatus =
      existing.requestType === "REPLACEMENT"
        ? "REPLACEMENT_FULFILLED"
        : "MANUAL_REFUND_RECORDED";
  }

  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { _id: existing._id },
    {
      $set: {
        status: data.status,
        refundStatus: nextRefundStatus,
        refundMethodNote:
          data.refundMethodNote !== undefined
            ? data.refundMethodNote
            : existing.refundMethodNote,
        adminNotes:
          data.adminNotes !== undefined ? data.adminNotes : existing.adminNotes,
        reviewedBy: adminUser.fullName,
        reviewedAt: existing.reviewedAt ?? now,
        updatedAt: now,
      },
      $push: {
        timeline: {
          status: data.status,
          timestamp: now,
          actorRole: "admin",
          actorName: adminUser.fullName,
          note:
            data.adminNotes ??
            `Return status updated to ${RETURN_STATUS_LABELS[data.status]}`,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Return request not found.", 404);
  }

  const statusLabel = RETURN_STATUS_LABELS[updated.status];
  const dedupeKey = `return-status:${updated.returnNumber}:${updated.status}:${updated.timeline.length}`;

  void emitCustomerNotification({
    userIdHex: updated.userId.toHexString(),
    type: "RETURN_UPDATE",
    title: `${updated.returnNumber}: ${statusLabel}`,
    message: `Your ${updated.requestType.toLowerCase()} request for order ${updated.orderNumber} is now ${statusLabel}.`,
    href: "/account/returns",
    orderNumber: updated.orderNumber,
    dedupeKey: `customer-${dedupeKey}`,
  });

  const appUrl = getAppUrl();
  const tpl = buildReturnStatusEmailTemplate({
    customerName: updated.customerSnapshot.fullName,
    returnNumber: updated.returnNumber,
    orderNumber: updated.orderNumber,
    requestType: updated.requestType,
    status: updated.status,
    refundStatus: updated.refundStatus,
    refundAmount: updated.requestedAmount,
    adminNote: updated.adminNotes,
    returnsUrl: `${appUrl}/account/returns`,
  });

  void sendAndRecordEmail({
    dedupeKey: `email-${dedupeKey}`,
    template: "return-status",
    category: "transactional",
    to: updated.customerSnapshot.email,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    userIdHex: updated.userId.toHexString(),
    orderNumber: updated.orderNumber,
  });

  return serializeReturnRequest(updated);
}
