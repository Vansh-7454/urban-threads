import "server-only";
import { getShiprocketEnv, isShiprocketConfigured } from "@/config/env";
import { ServiceError } from "@/lib/services/errors";
import type { OrderDocument } from "@/types/order";

const SHIPROCKET_BASE_URL = "https://apiv2.shiprocket.in/v1/external";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getShiprocketToken(forceRefresh = false): Promise<string> {
  const env = getShiprocketEnv();
  if (!env) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Shiprocket credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured. Use Manual Courier & Tracking or configure Shiprocket in .env.local.",
      503,
    );
  }

  if (!forceRefresh && cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const res = await fetch(`${SHIPROCKET_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: env.email,
      password: env.password,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => null)) as {
    token?: string;
    message?: string;
  } | null;

  if (!res.ok || !payload?.token) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      payload?.message
        ? `Shiprocket authentication failed: ${payload.message}`
        : "Shiprocket authentication failed. Verify SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD.",
      502,
    );
  }

  cachedToken = {
    token: payload.token,
    expiresAt: Date.now() + 8 * 24 * 60 * 60 * 1000, // refresh every 8 days
  };
  return payload.token;
}

async function shiprocketRequest<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown },
): Promise<T> {
  const execute = async (token: string) =>
    fetch(`${SHIPROCKET_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(15000),
    });

  let token = await getShiprocketToken(false);
  let res = await execute(token);

  if (res.status === 401) {
    token = await getShiprocketToken(true);
    res = await execute(token);
  }

  const data = (await res.json().catch(() => null)) as
    | (T & { message?: string; errors?: unknown })
    | null;

  if (!res.ok || !data) {
    const errMsg =
      data && typeof data === "object" && "message" in data && data.message
        ? String(data.message)
        : `Shiprocket API error (${res.status})`;
    throw new ServiceError("INTERNAL_ERROR", errMsg, 502);
  }

  return data;
}

export interface ShiprocketCreatedShipment {
  shiprocketOrderId: string;
  shipmentId: string;
  awbCode: string | null;
  courierName: string | null;
  trackingUrl: string | null;
  labelUrl: string | null;
}

export interface ShiprocketTrackingSnapshot {
  courierName: string | null;
  awbCode: string | null;
  currentStatus: string | null;
  trackingUrl: string | null;
  estimatedDeliveryDate: Date | null;
  events: Array<{
    status: string;
    location: string | null;
    activity: string;
    timestamp: Date;
  }>;
}

export function isShiprocketReady(): boolean {
  return isShiprocketConfigured();
}

export async function createShiprocketOrderAndLabel(
  order: OrderDocument,
  dimensions: {
    lengthCm: number;
    breadthCm: number;
    heightCm: number;
    weightKg: number;
  },
): Promise<ShiprocketCreatedShipment> {
  const env = getShiprocketEnv();
  if (!env) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Shiprocket integration is not configured.",
      503,
    );
  }

  const nameParts = order.shippingAddressSnapshot.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || "-";

  const createPayload = {
    order_id: order.orderNumber,
    order_date: order.createdAt.toISOString().slice(0, 16).replace("T", " "),
    pickup_location: env.pickupLocation,
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: `${order.shippingAddressSnapshot.houseNumberOrBuilding}, ${order.shippingAddressSnapshot.locality}`,
    billing_address_2: order.shippingAddressSnapshot.landmark ?? "",
    billing_city: order.shippingAddressSnapshot.city,
    billing_pincode: order.shippingAddressSnapshot.pincode,
    billing_state: order.shippingAddressSnapshot.state,
    billing_country: "India",
    billing_email: order.customerSnapshot.email,
    billing_phone: order.shippingAddressSnapshot.phoneNumber,
    shipping_is_billing: true,
    order_items: order.items.map((item) => ({
      name: `${item.productName} (${item.selectedSize} / ${item.selectedColor})`,
      sku: item.variantSku || item.productId.toHexString().slice(-8),
      units: item.quantity,
      selling_price: item.unitPrice,
    })),
    payment_method: "COD",
    shipping_charges: order.shippingCharge,
    total_discount: order.discount,
    sub_total: order.totalAmount,
    length: dimensions.lengthCm,
    breadth: dimensions.breadthCm,
    height: dimensions.heightCm,
    weight: dimensions.weightKg,
  };

  interface CreateRes {
    order_id?: number | string;
    shipment_id?: number | string;
    awb_code?: string;
    courier_name?: string;
  }

  const created = await shiprocketRequest<CreateRes>("/orders/create/adhoc", {
    method: "POST",
    body: createPayload,
  });

  if (!created.order_id || !created.shipment_id) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Shiprocket did not return an order_id / shipment_id.",
      502,
    );
  }

  const shipmentId = String(created.shipment_id);
  const shiprocketOrderId = String(created.order_id);
  let awbCode = created.awb_code ? String(created.awb_code) : null;
  let courierName = created.courier_name ? String(created.courier_name) : null;
  let labelUrl: string | null = null;

  if (!awbCode) {
    try {
      const awbRes = await shiprocketRequest<{
        awb_assign_status?: number;
        response?: {
          data?: { awb_code?: string; courier_name?: string };
        };
      }>("/courier/assign/awb", {
        method: "POST",
        body: { shipment_id: shipmentId },
      });

      const assigned = awbRes.response?.data;
      if (assigned?.awb_code) awbCode = String(assigned.awb_code);
      if (assigned?.courier_name) courierName = String(assigned.courier_name);
    } catch {
      // Shipment created in Shiprocket even if auto-AWB needs courier selection in dashboard
    }
  }

  if (awbCode) {
    try {
      const labelRes = await shiprocketRequest<{
        label_created?: number;
        label_url?: string;
      }>("/courier/generate/label", {
        method: "POST",
        body: { shipment_id: [Number(shipmentId) || shipmentId] },
      });
      if (labelRes.label_url) {
        labelUrl = String(labelRes.label_url);
      }
    } catch {
      // Label generation failure must not discard valid created shipment
    }
  }

  return {
    shiprocketOrderId,
    shipmentId,
    awbCode,
    courierName,
    trackingUrl: awbCode ? `https://shiprocket.co/tracking/${awbCode}` : null,
    labelUrl,
  };
}

export async function fetchShiprocketTracking(params: {
  shipmentId?: string | null;
  awbCode?: string | null;
}): Promise<ShiprocketTrackingSnapshot> {
  const path = params.awbCode
    ? `/courier/track/awb/${encodeURIComponent(params.awbCode)}`
    : params.shipmentId
      ? `/courier/track/shipment/${encodeURIComponent(params.shipmentId)}`
      : null;

  if (!path) {
    throw new ServiceError(
      "BAD_REQUEST",
      "No Shiprocket AWB code or Shipment ID attached to this order yet.",
      400,
    );
  }

  interface TrackRes {
    tracking_data?: {
      track_status?: number;
      etd?: string;
      track_url?: string;
      shipment_track?: Array<{
        current_status?: string;
        courier_name?: string;
        awb_code?: string;
      }>;
      shipment_track_activities?: Array<{
        date?: string;
        status?: string;
        activity?: string;
        location?: string;
      }>;
    };
  }

  const raw = await shiprocketRequest<TrackRes>(path, { method: "GET" });
  const td = raw.tracking_data;
  const firstTrack = td?.shipment_track?.[0];

  const events = (td?.shipment_track_activities ?? [])
    .map((ev) => ({
      status: String(ev.status ?? "UPDATE").trim() || "UPDATE",
      location: ev.location ? String(ev.location).trim() : null,
      activity: String(ev.activity ?? ev.status ?? "Tracking update").trim(),
      timestamp:
        ev.date && !Number.isNaN(Date.parse(ev.date))
          ? new Date(ev.date)
          : new Date(),
    }))
    .slice(0, 30);

  return {
    courierName: firstTrack?.courier_name ?? null,
    awbCode: firstTrack?.awb_code ?? params.awbCode ?? null,
    currentStatus: firstTrack?.current_status ?? null,
    trackingUrl: td?.track_url ?? null,
    estimatedDeliveryDate:
      td?.etd && !Number.isNaN(Date.parse(td.etd)) ? new Date(td.etd) : null,
    events,
  };
}
