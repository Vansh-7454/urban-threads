import type { ObjectId } from "mongodb";

/* ============================================================================
 * 1. CUSTOMER IN-APP NOTIFICATIONS (`customerNotifications`)
 * ========================================================================== */

export const CUSTOMER_NOTIFICATION_TYPES = [
  "WELCOME",
  "ORDER_CONFIRMED",
  "ORDER_STATUS",
  "ORDER_SHIPPED",
  "ORDER_DELIVERED",
  "ORDER_CANCELLED",
  "RETURN_UPDATE",
  "LOYALTY_EARNED",
] as const;

export type CustomerNotificationType =
  (typeof CUSTOMER_NOTIFICATION_TYPES)[number];

export interface CustomerNotificationDocument {
  _id: ObjectId;
  userId: ObjectId;
  type: CustomerNotificationType;
  title: string;
  message: string;
  href: string;
  orderNumber: string | null;
  dedupeKey: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface SerializedCustomerNotification {
  id: string;
  type: CustomerNotificationType;
  title: string;
  message: string;
  href: string;
  orderNumber: string | null;
  isRead: boolean;
  createdAt: string;
}

export function serializeCustomerNotification(
  doc: CustomerNotificationDocument,
): SerializedCustomerNotification {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    href: doc.href,
    orderNumber: doc.orderNumber,
    isRead: doc.isRead,
    createdAt: doc.createdAt.toISOString(),
  };
}

/* ============================================================================
 * 2. CUSTOMER NOTIFICATION PREFERENCES (`notificationPreferences`)
 * ========================================================================== */

export interface CustomerNotificationPreferencesDocument {
  _id: ObjectId;
  userId: ObjectId;
  promotionalEmails: boolean;
  newCollectionAlerts: boolean;
  stockAndWishlistAlerts: boolean;
  marketingConsentUpdatedAt: Date | null;
  unsubscribedAllMarketingAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedNotificationPreferences {
  essentialTransactionalEmails: true;
  inAppOrderUpdates: true;
  promotionalEmails: boolean;
  newCollectionAlerts: boolean;
  stockAndWishlistAlerts: boolean;
  marketingConsentUpdatedAt: string | null;
  unsubscribedAllMarketingAt: string | null;
  updatedAt: string | null;
}

export function serializeNotificationPreferences(
  doc: CustomerNotificationPreferencesDocument | null,
): SerializedNotificationPreferences {
  if (!doc) {
    return {
      essentialTransactionalEmails: true,
      inAppOrderUpdates: true,
      promotionalEmails: false,
      newCollectionAlerts: false,
      stockAndWishlistAlerts: false,
      marketingConsentUpdatedAt: null,
      unsubscribedAllMarketingAt: null,
      updatedAt: null,
    };
  }

  return {
    essentialTransactionalEmails: true,
    inAppOrderUpdates: true,
    promotionalEmails: doc.promotionalEmails,
    newCollectionAlerts: doc.newCollectionAlerts,
    stockAndWishlistAlerts: doc.stockAndWishlistAlerts,
    marketingConsentUpdatedAt: doc.marketingConsentUpdatedAt
      ? doc.marketingConsentUpdatedAt.toISOString()
      : null,
    unsubscribedAllMarketingAt: doc.unsubscribedAllMarketingAt
      ? doc.unsubscribedAllMarketingAt.toISOString()
      : null,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ============================================================================
 * 3. TRANSACTIONAL EMAIL DELIVERY LOGS (`emailLogs`)
 * ========================================================================== */

export const EMAIL_TEMPLATES = [
  "welcome",
  "order-confirmation",
  "order-status",
  "order-shipped",
  "order-delivered",
  "order-cancelled",
  "password-reset",
  "admin-alert",
  "promotional-campaign",
  "abandoned-cart",
  "return-status",
  "support-ticket",
  "store-onboarding",
] as const;

export type EmailTemplateName = (typeof EMAIL_TEMPLATES)[number];

export const EMAIL_CATEGORIES = [
  "transactional",
  "admin_alert",
  "promotional",
] as const;

export type EmailCategory = (typeof EMAIL_CATEGORIES)[number];

export const EMAIL_DELIVERY_STATUSES = [
  "PENDING",
  "SENT",
  "FAILED",
  "SKIPPED_UNCONFIGURED",
  "BLOCKED_UNSUBSCRIBED",
  "INVALID_RECIPIENT",
] as const;

export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

export interface EmailLogDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  dedupeKey: string;
  template: EmailTemplateName;
  category: EmailCategory;
  recipientEmail: string;
  userId: ObjectId | null;
  orderNumber: string | null;
  subject: string;
  provider: "resend";
  status: EmailDeliveryStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: Date;
  sentAt: Date | null;
  updatedAt: Date;
}

export interface SerializedEmailLog {
  id: string;
  template: EmailTemplateName;
  category: EmailCategory;
  recipientEmail: string;
  orderNumber: string | null;
  subject: string;
  provider: "resend";
  status: EmailDeliveryStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: string;
  sentAt: string | null;
}

export function serializeEmailLog(doc: EmailLogDocument): SerializedEmailLog {
  return {
    id: doc._id.toHexString(),
    template: doc.template,
    category: doc.category,
    recipientEmail: doc.recipientEmail,
    orderNumber: doc.orderNumber,
    subject: doc.subject,
    provider: doc.provider,
    status: doc.status,
    providerMessageId: doc.providerMessageId,
    errorMessage: doc.errorMessage,
    attempts: doc.attempts,
    createdAt: doc.createdAt.toISOString(),
    sentAt: doc.sentAt ? doc.sentAt.toISOString() : null,
  };
}
