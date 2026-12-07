import type { ObjectId } from "mongodb";
import type { AddressType } from "@/types/address";

export const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PRIMARY_ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: "Order Placed",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/**
 * Statuses during which a customer is permitted to cancel an order online.
 * Once shipped, out for delivery, delivered, or already cancelled, online
 * customer cancellation is blocked.
 */
export const CUSTOMER_CANCELLABLE_STATUSES: readonly OrderStatus[] = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
] as const;

/**
 * Allowed forward/cancellation state transitions enforced on the server.
 */
export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["DELIVERED", "CANCELLED"],
  PROCESSING: ["DELIVERED", "CANCELLED"],
  PACKED: ["DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canCustomerCancelOrder(status: OrderStatus): boolean {
  return CUSTOMER_CANCELLABLE_STATUSES.includes(status);
}

export function isAllowedOrderStatusTransition(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): boolean {
  return ALLOWED_ORDER_STATUS_TRANSITIONS[currentStatus].includes(nextStatus);
}

export const PAYMENT_METHODS = ["COD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending (Pay on Delivery)",
  PAID: "Paid (COD Collected)",
  FAILED: "Collection Failed",
};

export interface OrderCustomerSnapshot {
  fullName: string;
  email: string;
  phone: string;
}

export interface OrderItemSnapshot {
  productId: ObjectId;
  variantSku: string | null;
  productName: string;
  productSlug: string;
  productImage: string;
  selectedSize: string;
  selectedColor: string;
  selectedColorHex: string;
  quantity: number;
  mrpPrice: number;
  unitPrice: number;
  itemSubtotal: number;
}

export interface OrderAddressSnapshot {
  fullName: string;
  phoneNumber: string;
  pincode: string;
  state: string;
  city: string;
  locality: string;
  houseNumberOrBuilding: string;
  landmark: string | null;
  addressType: AddressType;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  timestamp: Date;
  updatedByRole: "customer" | "admin" | "system";
  updatedById: string;
  updatedByName: string;
  note: string | null;
}

export interface OrderInternalNote {
  id: string;
  note: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

export interface OrderShippingHistoryEvent {
  status: string;
  location: string | null;
  activity: string;
  timestamp: Date;
}

export interface SerializedOrderShippingHistoryEvent {
  status: string;
  location: string | null;
  activity: string;
  timestamp: string;
}

export interface OrderShippingInfo {
  provider?: "manual" | "shiprocket";
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shiprocketOrderId?: string | null;
  shipmentId?: string | null;
  awbCode?: string | null;
  labelUrl?: string | null;
  manifestUrl?: string | null;
  currentCheckpoint?: string | null;
  lastSyncedAt?: Date | null;
  shippingHistory?: OrderShippingHistoryEvent[];
  shippedAt: Date | null;
  estimatedDeliveryDate: Date | null;
  deliveredAt: Date | null;
}

export interface OrderCancellationInfo {
  cancelledAt: Date;
  cancelledByRole: "customer" | "admin";
  cancelledById: string;
  reason: string | null;
  stockRestored: boolean;
}

export interface OrderDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  orderNumber: string;
  idempotencyKey: string;
  userId: ObjectId;
  customerSnapshot: OrderCustomerSnapshot;
  items: OrderItemSnapshot[];
  shippingAddressSnapshot: OrderAddressSnapshot;
  subtotal: number;
  discount: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscount?: number;
  shippingCharge: number;
  totalAmount: number;
  currency: "INR";
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentCollectedAt: Date | null;
  paymentUpdatedBy: string | null;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  internalNotes: OrderInternalNote[];
  shippingInfo: OrderShippingInfo;
  cancellation: OrderCancellationInfo | null;
  inventoryDeducted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedOrderItem {
  productId: string;
  variantSku: string | null;
  productName: string;
  productSlug: string;
  productImage: string;
  selectedSize: string;
  selectedColor: string;
  selectedColorHex: string;
  quantity: number;
  mrpPrice: number;
  unitPrice: number;
  itemSubtotal: number;
}

export interface SerializedOrderStatusEntry {
  status: OrderStatus;
  timestamp: string;
  updatedByRole: "customer" | "admin" | "system";
  updatedByName: string;
  note: string | null;
}

export interface SerializedOrderShippingInfo {
  provider: "manual" | "shiprocket";
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shiprocketOrderId: string | null;
  shipmentId: string | null;
  awbCode: string | null;
  labelUrl: string | null;
  manifestUrl: string | null;
  currentCheckpoint: string | null;
  lastSyncedAt: string | null;
  shippingHistory: SerializedOrderShippingHistoryEvent[];
  shippedAt: string | null;
  estimatedDeliveryDate: string | null;
  deliveredAt: string | null;
}

export interface SerializedCustomerOrder {
  id: string;
  orderNumber: string;
  items: SerializedOrderItem[];
  itemCount: number;
  shippingAddressSnapshot: OrderAddressSnapshot;
  subtotal: number;
  discount: number;
  loyaltyPointsRedeemed: number;
  loyaltyDiscount: number;
  shippingCharge: number;
  totalAmount: number;
  currency: "INR";
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentCollectedAt: string | null;
  orderStatus: OrderStatus;
  canCancel: boolean;
  statusHistory: SerializedOrderStatusEntry[];
  shippingInfo: SerializedOrderShippingInfo;
  cancellation: {
    cancelledAt: string;
    cancelledByRole: "customer" | "admin";
    reason: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedOrderInternalNote {
  id: string;
  note: string;
  authorName: string;
  createdAt: string;
}

export interface SerializedAdminOrder extends SerializedCustomerOrder {
  userId: string;
  customerSnapshot: OrderCustomerSnapshot;
  allowedNextStatuses: readonly OrderStatus[];
  internalNotes: SerializedOrderInternalNote[];
  inventoryDeducted: boolean;
  stockRestored: boolean;
}

export function serializeCustomerOrder(
  doc: OrderDocument,
): SerializedCustomerOrder {
  const itemCount = doc.items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: doc._id.toHexString(),
    orderNumber: doc.orderNumber,
    items: doc.items.map((item) => ({
      productId: item.productId.toHexString(),
      variantSku: item.variantSku,
      productName: item.productName,
      productSlug: item.productSlug,
      productImage: item.productImage,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
      selectedColorHex: item.selectedColorHex,
      quantity: item.quantity,
      mrpPrice: item.mrpPrice,
      unitPrice: item.unitPrice,
      itemSubtotal: item.itemSubtotal,
    })),
    itemCount,
    shippingAddressSnapshot: doc.shippingAddressSnapshot,
    subtotal: doc.subtotal,
    discount: doc.discount,
    loyaltyPointsRedeemed: doc.loyaltyPointsRedeemed ?? 0,
    loyaltyDiscount: doc.loyaltyDiscount ?? 0,
    shippingCharge: doc.shippingCharge,
    totalAmount: doc.totalAmount,
    currency: doc.currency,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    paymentCollectedAt: doc.paymentCollectedAt
      ? doc.paymentCollectedAt.toISOString()
      : null,
    orderStatus: doc.orderStatus,
    canCancel: canCustomerCancelOrder(doc.orderStatus),
    statusHistory: doc.statusHistory.map((entry) => ({
      status: entry.status,
      timestamp: entry.timestamp.toISOString(),
      updatedByRole: entry.updatedByRole,
      updatedByName:
        entry.updatedByRole === "admin"
          ? "URBAN THREADS Fulfillment"
          : entry.updatedByName,
      note: entry.note,
    })),
    shippingInfo: {
      provider: doc.shippingInfo.provider ?? "manual",
      courierName: doc.shippingInfo.courierName,
      trackingNumber: doc.shippingInfo.trackingNumber,
      trackingUrl: doc.shippingInfo.trackingUrl,
      shiprocketOrderId: doc.shippingInfo.shiprocketOrderId ?? null,
      shipmentId: doc.shippingInfo.shipmentId ?? null,
      awbCode: doc.shippingInfo.awbCode ?? null,
      labelUrl: doc.shippingInfo.labelUrl ?? null,
      manifestUrl: doc.shippingInfo.manifestUrl ?? null,
      currentCheckpoint: doc.shippingInfo.currentCheckpoint ?? null,
      lastSyncedAt: doc.shippingInfo.lastSyncedAt
        ? doc.shippingInfo.lastSyncedAt.toISOString()
        : null,
      shippingHistory: (doc.shippingInfo.shippingHistory ?? []).map((ev) => ({
        status: ev.status,
        location: ev.location,
        activity: ev.activity,
        timestamp: ev.timestamp.toISOString(),
      })),
      shippedAt: doc.shippingInfo.shippedAt
        ? doc.shippingInfo.shippedAt.toISOString()
        : null,
      estimatedDeliveryDate: doc.shippingInfo.estimatedDeliveryDate
        ? doc.shippingInfo.estimatedDeliveryDate.toISOString()
        : null,
      deliveredAt: doc.shippingInfo.deliveredAt
        ? doc.shippingInfo.deliveredAt.toISOString()
        : null,
    },
    cancellation: doc.cancellation
      ? {
          cancelledAt: doc.cancellation.cancelledAt.toISOString(),
          cancelledByRole: doc.cancellation.cancelledByRole,
          reason: doc.cancellation.reason,
        }
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeAdminOrder(doc: OrderDocument): SerializedAdminOrder {
  const base = serializeCustomerOrder(doc);

  return {
    ...base,
    userId: doc.userId.toHexString(),
    customerSnapshot: doc.customerSnapshot,
    allowedNextStatuses: ALLOWED_ORDER_STATUS_TRANSITIONS[doc.orderStatus],
    statusHistory: doc.statusHistory.map((entry) => ({
      status: entry.status,
      timestamp: entry.timestamp.toISOString(),
      updatedByRole: entry.updatedByRole,
      updatedByName: entry.updatedByName,
      note: entry.note,
    })),
    internalNotes: doc.internalNotes.map((n) => ({
      id: n.id,
      note: n.note,
      authorName: n.authorName,
      createdAt: n.createdAt.toISOString(),
    })),
    inventoryDeducted: doc.inventoryDeducted,
    stockRestored: doc.cancellation?.stockRestored ?? false,
  };
}
