import type { ObjectId } from "mongodb";
import type { OrderAddressSnapshot, OrderStatus, SerializedAdminOrder } from "@/types/order";

/* ============================================================================
 * 1. STORE SETTINGS (`storeSettings`)
 * ========================================================================== */

export interface StoreSettingsDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  key: string;
  storeName: string;
  tagline: string;
  logoUrl: string;
  primaryColor?: string;
  accentColor?: string;
  contactEmail: string;
  contactPhone: string;
  storeAddress: string;
  currency: "INR";
  shippingCharge: number;
  freeShippingThreshold: number;
  lowStockThreshold: number;
  abandonedCartThresholdHours?: number;
  announcementText: string;
  returnPolicy?: string;
  shippingPolicy?: string;
  privacyPolicy?: string;
  termsPolicy?: string;
  updatedBy: string | null;
  updatedAt: Date;
}

export interface SerializedStoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  primaryColor?: string;
  accentColor?: string;
  contactEmail: string;
  contactPhone: string;
  storeAddress: string;
  currency: "INR";
  shippingCharge: number;
  freeShippingThreshold: number;
  lowStockThreshold: number;
  abandonedCartThresholdHours: number;
  announcementText: string;
  returnPolicy?: string;
  shippingPolicy?: string;
  privacyPolicy?: string;
  termsPolicy?: string;
  updatedAt: string | null;
}

/* ============================================================================
 * 2. INVENTORY ADJUSTMENT LOGS (`inventoryLogs`)
 * ========================================================================== */

export interface InventoryLogDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  productId: ObjectId;
  productName: string;
  sku: string;
  variantSku: string | null;
  size: string | null;
  color: string | null;
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  adminId: string;
  adminName: string;
  createdAt: Date;
}

export interface SerializedInventoryLog {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  variantSku: string | null;
  size: string | null;
  color: string | null;
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  adminName: string;
  createdAt: string;
}

export type StockHealthStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface AdminInventoryRow {
  rowKey: string;
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  sku: string;
  variantSku: string | null;
  size: string;
  color: string;
  colorHex: string;
  availableStock: number;
  productTotalStock: number;
  stockStatus: StockHealthStatus;
  isActive: boolean;
}

/* ============================================================================
 * 3. COUPONS & DISCOUNTS (`coupons`)
 * ========================================================================== */

export const COUPON_DISCOUNT_TYPES = ["PERCENTAGE", "FIXED"] as const;
export type CouponDiscountType = (typeof COUPON_DISCOUNT_TYPES)[number];

export interface CouponUserUsage {
  userId: ObjectId;
  count: number;
}

export interface CouponDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscountAmount: number | null;
  startDate: Date;
  expiryDate: Date;
  usageLimit: number | null;
  perCustomerLimit: number;
  usedCount: number;
  usagesByUser: CouponUserUsage[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedCoupon {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscountAmount: number | null;
  startDate: string;
  expiryDate: string;
  usageLimit: number | null;
  perCustomerLimit: number;
  usedCount: number;
  isActive: boolean;
  isExpired: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeCoupon(doc: CouponDocument): SerializedCoupon {
  const now = Date.now();
  return {
    id: doc._id.toHexString(),
    code: doc.code,
    description: doc.description,
    discountType: doc.discountType,
    discountValue: doc.discountValue,
    minOrderValue: doc.minOrderValue,
    maxDiscountAmount: doc.maxDiscountAmount,
    startDate: doc.startDate.toISOString(),
    expiryDate: doc.expiryDate.toISOString(),
    usageLimit: doc.usageLimit,
    perCustomerLimit: doc.perCustomerLimit,
    usedCount: doc.usedCount,
    isActive: doc.isActive,
    isExpired: doc.expiryDate.getTime() < now,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ============================================================================
 * 4. PRODUCT REVIEWS (`reviews`)
 * ========================================================================== */

export const REVIEW_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "HIDDEN",
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface ReviewDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  productId: ObjectId;
  productName: string;
  productSlug: string;
  productImage: string;
  userId: ObjectId;
  customerName: string;
  customerEmail: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  status: ReviewStatus;
  moderatedBy: string | null;
  moderatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedPublicReview {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface SerializedAdminReview extends SerializedPublicReview {
  productName: string;
  productSlug: string;
  productImage: string;
  customerEmail: string;
  status: ReviewStatus;
  moderatedAt: string | null;
}

export function serializePublicReview(
  doc: ReviewDocument,
): SerializedPublicReview {
  return {
    id: doc._id.toHexString(),
    productId: doc.productId.toHexString(),
    customerName: doc.customerName,
    rating: doc.rating,
    title: doc.title,
    comment: doc.comment,
    isVerifiedPurchase: doc.isVerifiedPurchase,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeAdminReview(
  doc: ReviewDocument,
): SerializedAdminReview {
  return {
    ...serializePublicReview(doc),
    productName: doc.productName,
    productSlug: doc.productSlug,
    productImage: doc.productImage,
    customerEmail: doc.customerEmail,
    status: doc.status,
    moderatedAt: doc.moderatedAt ? doc.moderatedAt.toISOString() : null,
  };
}

/* ============================================================================
 * 5. ADMIN NOTIFICATIONS (`adminNotifications`)
 * ========================================================================== */

export const ADMIN_NOTIFICATION_TYPES = [
  "NEW_ORDER",
  "ORDER_CANCELLED",
  "ORDER_STATUS",
  "LOW_STOCK",
  "OUT_OF_STOCK",
  "INVENTORY_ADJUSTMENT",
  "NEW_CUSTOMER",
  "RETURN_REQUESTED",
  "SUPPORT_TICKET",
] as const;

export type AdminNotificationType = (typeof ADMIN_NOTIFICATION_TYPES)[number];

export interface AdminNotificationDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  type: AdminNotificationType;
  title: string;
  message: string;
  href: string;
  dedupeKey: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface SerializedAdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

export function serializeAdminNotification(
  doc: AdminNotificationDocument,
): SerializedAdminNotification {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    href: doc.href,
    isRead: doc.isRead,
    createdAt: doc.createdAt.toISOString(),
  };
}

/* ============================================================================
 * 6. ADMIN CUSTOMERS & DASHBOARD ANALYTICS DTOs
 * ========================================================================== */

export interface AdminCustomerRow {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminCustomerDetail extends AdminCustomerRow {
  orders: SerializedAdminOrder[];
  savedAddresses: Array<OrderAddressSnapshot & { id: string; isDefault: boolean }>;
}

export interface DashboardRevenuePoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "03 Dec"
  revenue: number;
  orders: number;
}

export interface DashboardStatusSlice {
  status: OrderStatus;
  count: number;
}

export interface DashboardBestSeller {
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  unitsSold: number;
  revenue: number;
}

export interface DashboardLowStockItem {
  id: string;
  name: string;
  sku: string;
  image: string;
  stock: number;
  isActive: boolean;
}

export interface AdminDashboardOverview {
  revenueDefinition: string;
  kpis: {
    grossRevenue: number;
    collectedCodRevenue: number;
    totalOrders: number;
    totalProducts: number;
    activeProducts: number;
    totalCustomers: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    lowStockCount: number;
    lowStockThreshold: number;
  };
  revenueTrend: DashboardRevenuePoint[];
  statusDistribution: DashboardStatusSlice[];
  bestSellers: DashboardBestSeller[];
  recentOrders: SerializedAdminOrder[];
  recentCustomers: AdminCustomerRow[];
  lowStockProducts: DashboardLowStockItem[];
  shippingSummary?: {
    pendingShipmentsCount: number;
    inTransitCount: number;
    deliveredCount: number;
    missingTrackingCount: number;
    delayedDeliveriesCount: number;
    providerConfigured: boolean;
    providerName: "Shiprocket" | "Manual Courier";
  };
  supportSummary?: {
    openTicketsCount: number;
    inProgressTicketsCount: number;
    unresolvedTicketsCount: number;
    resolvedTicketsCount: number;
  };
}
