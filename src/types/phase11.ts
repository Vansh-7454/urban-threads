import type { ObjectId } from "mongodb";
import type { OrderStatus } from "@/types/order";

/* ============================================================================
 * 1. SCHEDULED PROMOTIONAL CAMPAIGNS & BANNERS (`campaigns`)
 * ========================================================================== */

export const CAMPAIGN_PLACEMENTS = [
  "HOMEPAGE_BANNER",
  "SHOP_SPOTLIGHT",
] as const;

export type CampaignPlacement = (typeof CAMPAIGN_PLACEMENTS)[number];

export interface CampaignDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  title: string;
  badgeText: string;
  subtitle: string;
  discountHighlight: string;
  linkedCouponCode: string | null;
  ctaLabel: string;
  ctaHref: string;
  placement: CampaignPlacement;
  priority: number;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedCampaign {
  id: string;
  title: string;
  badgeText: string;
  subtitle: string;
  discountHighlight: string;
  linkedCouponCode: string | null;
  ctaLabel: string;
  ctaHref: string;
  placement: CampaignPlacement;
  priority: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isLiveNow: boolean;
  isExpired: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeCampaign(doc: CampaignDocument): SerializedCampaign {
  const now = Date.now();
  const isExpired = doc.endDate.getTime() < now;
  const isStarted = doc.startDate.getTime() <= now;
  return {
    id: doc._id.toHexString(),
    title: doc.title,
    badgeText: doc.badgeText,
    subtitle: doc.subtitle,
    discountHighlight: doc.discountHighlight,
    linkedCouponCode: doc.linkedCouponCode,
    ctaLabel: doc.ctaLabel,
    ctaHref: doc.ctaHref,
    placement: doc.placement,
    priority: doc.priority,
    startDate: doc.startDate.toISOString(),
    endDate: doc.endDate.toISOString(),
    isActive: doc.isActive,
    isExpired,
    isLiveNow: doc.isActive && isStarted && !isExpired,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ============================================================================
 * 2. CUSTOMER LOYALTY & REWARD POINTS (`loyaltyAccounts`, `loyaltyTransactions`)
 * ========================================================================== */

export const LOYALTY_TIERS = ["BRONZE", "SILVER", "GOLD"] as const;
export type LoyaltyTier = (typeof LOYALTY_TIERS)[number];

export const LOYALTY_TX_TYPES = [
  "EARN_ORDER",
  "REDEEM_ORDER",
  "REFUND_REVERSAL",
  "ADMIN_ADJUSTMENT",
] as const;
export type LoyaltyTxType = (typeof LOYALTY_TX_TYPES)[number];

export interface LoyaltyAccountDocument {
  _id: ObjectId;
  userId: ObjectId;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  tier: LoyaltyTier;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoyaltyTransactionDocument {
  _id: ObjectId;
  userId: ObjectId;
  type: LoyaltyTxType;
  pointsDelta: number;
  balanceAfter: number;
  orderNumber: string | null;
  dedupeKey: string;
  description: string;
  createdAt: Date;
}

export interface SerializedLoyaltyTransaction {
  id: string;
  type: LoyaltyTxType;
  pointsDelta: number;
  balanceAfter: number;
  orderNumber: string | null;
  description: string;
  createdAt: string;
}

export interface SerializedLoyaltyAccount {
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  tier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  pointsToNextTier: number;
  minRedeemPoints: number;
  maxRedeemPercentOfSubtotal: number;
  transactions: SerializedLoyaltyTransaction[];
}

export function computeLoyaltyTier(lifetimeEarned: number): {
  tier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  pointsToNextTier: number;
} {
  if (lifetimeEarned >= 1000) {
    return { tier: "GOLD", nextTier: null, pointsToNextTier: 0 };
  }
  if (lifetimeEarned >= 300) {
    return {
      tier: "SILVER",
      nextTier: "GOLD",
      pointsToNextTier: 1000 - lifetimeEarned,
    };
  }
  return {
    tier: "BRONZE",
    nextTier: "SILVER",
    pointsToNextTier: 300 - lifetimeEarned,
  };
}

export function serializeLoyaltyTransaction(
  doc: LoyaltyTransactionDocument,
): SerializedLoyaltyTransaction {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    pointsDelta: doc.pointsDelta,
    balanceAfter: doc.balanceAfter,
    orderNumber: doc.orderNumber,
    description: doc.description,
    createdAt: doc.createdAt.toISOString(),
  };
}

/* ============================================================================
 * 3. RETURNS & REPLACEMENTS (`returns`)
 * ========================================================================== */

export const RETURN_REQUEST_TYPES = ["RETURN", "REPLACEMENT"] as const;
export type ReturnRequestType = (typeof RETURN_REQUEST_TYPES)[number];

export const RETURN_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "ITEM_RECEIVED",
  "REFUND_INITIATED",
  "REFUND_RECORDED",
  "REPLACEMENT_DISPATCHED",
  "CLOSED",
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved (Pickup Scheduled)",
  REJECTED: "Rejected",
  ITEM_RECEIVED: "Item Received at Studio",
  REFUND_INITIATED: "Manual Refund Initiated",
  REFUND_RECORDED: "Manual Refund Recorded",
  REPLACEMENT_DISPATCHED: "Replacement Dispatched",
  CLOSED: "Closed",
};

export const REFUND_STATUSES = [
  "NOT_APPLICABLE",
  "PENDING_MANUAL_REFUND",
  "MANUAL_REFUND_RECORDED",
  "REPLACEMENT_PENDING",
  "REPLACEMENT_FULFILLED",
] as const;
export type ReturnRefundStatus = (typeof REFUND_STATUSES)[number];

export const REFUND_STATUS_LABELS: Record<ReturnRefundStatus, string> = {
  NOT_APPLICABLE: "Not Applicable",
  PENDING_MANUAL_REFUND: "Pending Manual COD/UPI Refund",
  MANUAL_REFUND_RECORDED: "Manual Refund Settled",
  REPLACEMENT_PENDING: "Replacement Pending",
  REPLACEMENT_FULFILLED: "Replacement Dispatched",
};

export const RETURN_REASON_CATEGORIES = [
  "SIZE_FIT_ISSUE",
  "DEFECTIVE_OR_DAMAGED",
  "WRONG_ITEM_RECEIVED",
  "FABRIC_COLOR_MISMATCH",
  "OTHER",
] as const;
export type ReturnReasonCategory = (typeof RETURN_REASON_CATEGORIES)[number];

export const RETURN_REASON_LABELS: Record<ReturnReasonCategory, string> = {
  SIZE_FIT_ISSUE: "Size or fit did not suit",
  DEFECTIVE_OR_DAMAGED: "Manufacturing defect or transit damage",
  WRONG_ITEM_RECEIVED: "Wrong item / size delivered",
  FABRIC_COLOR_MISMATCH: "Colour or fabric differed from expectations",
  OTHER: "Other reason",
};

export interface ReturnLineItem {
  productId: ObjectId;
  variantSku: string | null;
  productName: string;
  productSlug: string;
  productImage: string;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  unitPrice: number;
}

export interface ReturnTimelineEntry {
  status: ReturnStatus;
  timestamp: Date;
  actorRole: "customer" | "admin";
  actorName: string;
  note: string | null;
}

export interface ReturnDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  returnNumber: string;
  orderId: ObjectId;
  orderNumber: string;
  userId: ObjectId;
  customerSnapshot: {
    fullName: string;
    email: string;
    phone: string;
  };
  requestType: ReturnRequestType;
  reasonCategory: ReturnReasonCategory;
  reasonDetails: string;
  items: ReturnLineItem[];
  requestedAmount: number;
  status: ReturnStatus;
  refundStatus: ReturnRefundStatus;
  refundMethodNote: string | null;
  adminNotes: string | null;
  timeline: ReturnTimelineEntry[];
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedReturnRequest {
  id: string;
  returnNumber: string;
  orderNumber: string;
  customerSnapshot: {
    fullName: string;
    email: string;
    phone: string;
  };
  requestType: ReturnRequestType;
  reasonCategory: ReturnReasonCategory;
  reasonDetails: string;
  items: Array<{
    productId: string;
    variantSku: string | null;
    productName: string;
    productSlug: string;
    productImage: string;
    selectedSize: string;
    selectedColor: string;
    quantity: number;
    unitPrice: number;
  }>;
  requestedAmount: number;
  status: ReturnStatus;
  refundStatus: ReturnRefundStatus;
  refundMethodNote: string | null;
  adminNotes: string | null;
  timeline: Array<{
    status: ReturnStatus;
    timestamp: string;
    actorRole: "customer" | "admin";
    actorName: string;
    note: string | null;
  }>;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function serializeReturnRequest(
  doc: ReturnDocument,
): SerializedReturnRequest {
  return {
    id: doc._id.toHexString(),
    returnNumber: doc.returnNumber,
    orderNumber: doc.orderNumber,
    customerSnapshot: doc.customerSnapshot,
    requestType: doc.requestType,
    reasonCategory: doc.reasonCategory,
    reasonDetails: doc.reasonDetails,
    items: doc.items.map((it) => ({
      productId: it.productId.toHexString(),
      variantSku: it.variantSku,
      productName: it.productName,
      productSlug: it.productSlug,
      productImage: it.productImage,
      selectedSize: it.selectedSize,
      selectedColor: it.selectedColor,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
    requestedAmount: doc.requestedAmount,
    status: doc.status,
    refundStatus: doc.refundStatus,
    refundMethodNote: doc.refundMethodNote,
    adminNotes: doc.adminNotes,
    timeline: doc.timeline.map((t) => ({
      status: t.status,
      timestamp: t.timestamp.toISOString(),
      actorRole: t.actorRole,
      actorName: t.actorName,
      note: t.note,
    })),
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ============================================================================
 * 4. ABANDONED CART RECOVERY (`abandonedCartReminders`)
 * ========================================================================== */

export type AbandonedReminderStatus =
  | "SENT"
  | "FAILED"
  | "SKIPPED_UNCONFIGURED"
  | "BLOCKED_UNSUBSCRIBED";

export interface AbandonedCartReminderDocument {
  _id: ObjectId;
  cartId: ObjectId;
  userId: ObjectId;
  recipientEmail: string;
  cartUpdatedAtSnapshot: Date;
  itemCount: number;
  cartValue: number;
  dedupeKey: string;
  status: AbandonedReminderStatus;
  errorMessage: string | null;
  sentAt: Date | null;
  createdAt: Date;
}

export interface AdminAbandonedCartRow {
  cartId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  itemCount: number;
  cartValue: number;
  previewItems: Array<{
    productName: string;
    selectedSize: string;
    selectedColor: string;
    quantity: number;
  }>;
  lastActivityAt: string;
  inactiveHours: number;
  hasMarketingConsent: boolean;
  reminderAlreadySentForSnapshot: boolean;
  lastReminderStatus: AbandonedReminderStatus | null;
  lastReminderAt: string | null;
}

/* ============================================================================
 * 5. STORE OPERATIONS: FAQS & SUPPORT TICKETS (`faqs`, `supportTickets`)
 * ========================================================================== */

export const FAQ_CATEGORIES = [
  "ORDERS",
  "SHIPPING",
  "RETURNS",
  "SIZING",
  "LOYALTY",
  "GENERAL",
] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export interface FaqDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  question: string;
  answer: string;
  category: FaqCategory;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedFaq {
  id: string;
  question: string;
  answer: string;
  category: FaqCategory;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeFaq(doc: FaqDocument): SerializedFaq {
  return {
    id: doc._id.toHexString(),
    question: doc.question,
    answer: doc.answer,
    category: doc.category,
    displayOrder: doc.displayOrder,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const SUPPORT_TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export interface SupportTicketDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  ticketNumber: string;
  userId: ObjectId | null;
  name: string;
  email: string;
  orderNumber: string | null;
  category: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string | null;
  repliedBy: string | null;
  repliedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedSupportTicket {
  id: string;
  ticketNumber: string;
  name: string;
  email: string;
  orderNumber: string | null;
  category: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function serializeSupportTicket(
  doc: SupportTicketDocument,
): SerializedSupportTicket {
  return {
    id: doc._id.toHexString(),
    ticketNumber: doc.ticketNumber,
    name: doc.name,
    email: doc.email,
    orderNumber: doc.orderNumber,
    category: doc.category,
    subject: doc.subject,
    message: doc.message,
    status: doc.status,
    adminReply: doc.adminReply,
    repliedAt: doc.repliedAt ? doc.repliedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ============================================================================
 * 6. SALES & BUSINESS ANALYTICS REPORT (`GET /api/admin/analytics`)
 * ========================================================================== */

export const ANALYTICS_PERIODS = [
  "daily",
  "weekly",
  "monthly",
  "yearly",
] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

export interface AdminSalesAnalyticsReport {
  period: AnalyticsPeriod;
  periodLabel: string;
  rangeStart: string;
  rangeEnd: string;
  summary: {
    grossRevenue: number;
    collectedCodRevenue: number;
    totalOrders: number;
    activeAndDeliveredOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
    totalDiscountGiven: number;
    unitsSold: number;
  };
  timeSeries: Array<{
    bucket: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
  productPerformance: Array<{
    productId: string;
    productName: string;
    productSlug: string;
    productImage: string;
    unitsSold: number;
    revenue: number;
    currentStock: number | null;
  }>;
  categoryPerformance: Array<{
    categorySlug: string;
    categoryName: string;
    unitsSold: number;
    revenue: number;
    orderCount: number;
  }>;
  customerTrends: {
    totalCustomers: number;
    newCustomersInRange: number;
    activeOrderingCustomersInRange: number;
    repeatCustomersAllTime: number;
    repeatPurchaseRatePct: number;
  };
  orderStatusBreakdown: Array<{ status: OrderStatus; count: number }>;
  stockMovementsSummary: {
    manualAdjustmentsInRange: number;
    netManualStockDelta: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
}
