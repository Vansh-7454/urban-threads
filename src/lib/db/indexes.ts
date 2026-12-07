import "server-only";
import type { Collection, Document } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { getCollection } from "@/lib/mongodb";
import type { CategoryDocument, ProductDocument } from "@/types/catalog";
import type {
  PasswordResetTokenDocument,
  SessionDocument,
  UserDocument,
} from "@/types/auth";
import type { CartDocument, WishlistDocument } from "@/types/cart";
import type { AddressDocument } from "@/types/address";
import type { OrderDocument } from "@/types/order";
import type {
  AdminNotificationDocument,
  CouponDocument,
  InventoryLogDocument,
  ReviewDocument,
  StoreSettingsDocument,
} from "@/types/admin";
import type {
  CustomerNotificationDocument,
  CustomerNotificationPreferencesDocument,
  EmailLogDocument,
} from "@/types/notification";
import type {
  AbandonedCartReminderDocument,
  CampaignDocument,
  FaqDocument,
  LoyaltyAccountDocument,
  LoyaltyTransactionDocument,
  ReturnDocument,
  SupportTicketDocument,
} from "@/types/phase11";
import type {
  AuditLogDocument,
  OnboardingInviteDocument,
  PlatformErrorDocument,
  SaasPlanDocument,
  StoreDocument,
} from "@/types/saas";

declare global {
  var __utEnsuredIndexGroups: Set<string> | undefined;
}

const ensuredGroups =
  globalThis.__utEnsuredIndexGroups ??
  (globalThis.__utEnsuredIndexGroups = new Set<string>());

let indexesEnsured = false;
let authIndexesEnsured = false;
let cartWishlistIndexesEnsured = false;
let addressIndexesEnsured = false;
let orderIndexesEnsured = false;
let adminIndexesEnsured = false;
let notificationIndexesEnsured = false;
let phase11IndexesEnsured = false;
let phase14IndexesEnsured = false;

async function dropLegacyIndexIfPresent<T extends Document>(
  col: Collection<T>,
  indexName: string,
): Promise<void> {
  try {
    const existing = await col.indexes();
    if (existing.some((idx) => idx.name === indexName)) {
      await col.dropIndex(indexName);
    }
  } catch {
    // Ignore when collection or index does not exist yet
  }
}

/**
 * Ensures all required MongoDB indexes for `products` and `categories` exist.
 * Safe to invoke multiple times; executes once per server process lifecycle.
 */
export async function ensureCatalogIndexes(): Promise<void> {
  if (indexesEnsured) return;

  const [products, categories] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
  ]);

  await Promise.all([
    dropLegacyIndexIfPresent(products, "idx_products_slug_unique"),
    dropLegacyIndexIfPresent(products, "idx_products_sku_unique"),
    dropLegacyIndexIfPresent(categories, "idx_categories_slug_unique"),
  ]);

  await Promise.all([
    products.createIndexes([
      {
        key: { storeId: 1, slug: 1 },
        unique: true,
        name: "idx_products_store_slug_unique",
      },
      {
        key: { storeId: 1, sku: 1 },
        unique: true,
        name: "idx_products_store_sku_unique",
      },
      { key: { storeId: 1, isActive: 1 }, name: "idx_products_store_active" },
      { key: { categoryId: 1 }, name: "idx_products_category_id" },
      { key: { isActive: 1 }, name: "idx_products_is_active" },
      { key: { isFeatured: 1 }, name: "idx_products_is_featured" },
      { key: { isNewArrival: 1 }, name: "idx_products_is_new_arrival" },
      { key: { price: 1 }, name: "idx_products_price" },
      { key: { createdAt: -1 }, name: "idx_products_created_at" },
    ]),
    categories.createIndexes([
      {
        key: { storeId: 1, slug: 1 },
        unique: true,
        name: "idx_categories_store_slug_unique",
      },
      { key: { storeId: 1, isActive: 1 }, name: "idx_categories_store_active" },
      { key: { parentId: 1 }, name: "idx_categories_parent_id" },
      { key: { isActive: 1 }, name: "idx_categories_is_active" },
      { key: { displayOrder: 1 }, name: "idx_categories_display_order" },
    ]),
  ]);

  indexesEnsured = true;
}

/**
 * Ensures unique and TTL indexes for `users`, `sessions`, and `passwordResetTokens`.
 * Safe to invoke repeatedly; runs once per server lifecycle.
 */
export async function ensureAuthIndexes(): Promise<void> {
  if (authIndexesEnsured || ensuredGroups.has("auth")) {
    authIndexesEnsured = true;
    return;
  }

  const [users, sessions, resetTokens] = await Promise.all([
    getCollection<UserDocument>(COLLECTIONS.USERS),
    getCollection<SessionDocument>(COLLECTIONS.SESSIONS),
    getCollection<PasswordResetTokenDocument>(
      COLLECTIONS.PASSWORD_RESET_TOKENS,
    ),
  ]);

  await Promise.all([
    users.createIndexes([
      { key: { email: 1 }, unique: true, name: "idx_users_email_unique" },
      { key: { role: 1 }, name: "idx_users_role" },
      { key: { isActive: 1 }, name: "idx_users_is_active" },
    ]),
    users
      .createIndex(
        { phone: 1 },
        {
          unique: true,
          name: "idx_users_phone_unique",
          partialFilterExpression: { phone: { $type: "string", $gt: "" } },
        },
      )
      .catch((err) => {
        console.warn(
          "[indexes] Could not create unique phone index (existing duplicate phone numbers may be present):",
          err instanceof Error ? err.message : err,
        );
      }),
    sessions.createIndexes([
      {
        key: { tokenHash: 1 },
        unique: true,
        name: "idx_sessions_token_hash_unique",
      },
      { key: { userId: 1 }, name: "idx_sessions_user_id" },
      {
        key: { expiresAt: 1 },
        expireAfterSeconds: 0,
        name: "idx_sessions_expires_ttl",
      },
    ]),
    resetTokens.createIndexes([
      {
        key: { tokenHash: 1 },
        unique: true,
        name: "idx_reset_tokens_hash_unique",
      },
      { key: { userId: 1 }, name: "idx_reset_tokens_user_id" },
      {
        key: { expiresAt: 1 },
        expireAfterSeconds: 0,
        name: "idx_reset_tokens_expires_ttl",
      },
    ]),
  ]);

  authIndexesEnsured = true;
  ensuredGroups.add("auth");
}

/**
 * Ensures unique `userId` indexes on `carts` and `wishlists` so each registered
 * customer has at most one active cart document and one wishlist document.
 */
export async function ensureCartAndWishlistIndexes(): Promise<void> {
  if (cartWishlistIndexesEnsured) return;

  const [carts, wishlists] = await Promise.all([
    getCollection<CartDocument>(COLLECTIONS.CARTS),
    getCollection<WishlistDocument>(COLLECTIONS.WISHLISTS),
  ]);

  await Promise.all([
    dropLegacyIndexIfPresent(carts, "idx_carts_user_id_unique"),
    dropLegacyIndexIfPresent(wishlists, "idx_wishlists_user_id_unique"),
  ]);

  await Promise.all([
    carts.createIndexes([
      {
        key: { userId: 1, storeId: 1 },
        unique: true,
        name: "idx_carts_user_store_unique",
      },
      { key: { "items.productId": 1 }, name: "idx_carts_item_product_id" },
    ]),
    wishlists.createIndexes([
      {
        key: { userId: 1, storeId: 1 },
        unique: true,
        name: "idx_wishlists_user_store_unique",
      },
    ]),
  ]);

  cartWishlistIndexesEnsured = true;
}

/**
 * Ensures `userId` query indexes and a partial unique index on `addresses`
 * guaranteeing at most one default address (`isDefault: true`) per customer.
 */
export async function ensureAddressIndexes(): Promise<void> {
  if (addressIndexesEnsured) return;

  const addresses = await getCollection<AddressDocument>(COLLECTIONS.ADDRESSES);

  await addresses.createIndexes([
    {
      key: { userId: 1, isDefault: -1, updatedAt: -1 },
      name: "idx_addresses_user_default_updated",
    },
    {
      key: { userId: 1, isDefault: 1 },
      unique: true,
      partialFilterExpression: { isDefault: true },
      name: "idx_addresses_single_default_per_user",
    },
  ]);

  addressIndexesEnsured = true;
}

/**
 * Ensures unique `orderNumber`, per-user `idempotencyKey`, and customer/admin
 * query indexes on the `orders` collection.
 */
export async function ensureOrderIndexes(): Promise<void> {
  if (orderIndexesEnsured) return;

  const orders = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);

  await orders.createIndexes([
    {
      key: { orderNumber: 1 },
      unique: true,
      name: "idx_orders_order_number_unique",
    },
    {
      key: { userId: 1, idempotencyKey: 1 },
      unique: true,
      name: "idx_orders_user_idempotency_unique",
    },
    {
      key: { userId: 1, createdAt: -1 },
      name: "idx_orders_user_created_at",
    },
    {
      key: { orderStatus: 1, createdAt: -1 },
      name: "idx_orders_status_created_at",
    },
    {
      key: { paymentStatus: 1, createdAt: -1 },
      name: "idx_orders_payment_created_at",
    },
    {
      key: { "customerSnapshot.email": 1 },
      name: "idx_orders_customer_email",
    },
  ]);

  orderIndexesEnsured = true;
}

/**
 * Ensures indexes for Phase 8 admin management collections:
 * `coupons`, `reviews`, `inventoryLogs`, `storeSettings`, and `adminNotifications`.
 */
export async function ensureAdminManagementIndexes(): Promise<void> {
  if (adminIndexesEnsured) return;

  const [coupons, reviews, invLogs, settings, notifications] =
    await Promise.all([
      getCollection<CouponDocument>(COLLECTIONS.COUPONS),
      getCollection<ReviewDocument>(COLLECTIONS.REVIEWS),
      getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
      getCollection<StoreSettingsDocument>(COLLECTIONS.STORE_SETTINGS),
      getCollection<AdminNotificationDocument>(COLLECTIONS.ADMIN_NOTIFICATIONS),
    ]);

  await dropLegacyIndexIfPresent(coupons, "idx_coupons_code_unique");

  await Promise.all([
    coupons.createIndexes([
      {
        key: { storeId: 1, code: 1 },
        unique: true,
        name: "idx_coupons_store_code_unique",
      },
      { key: { isActive: 1, expiryDate: 1 }, name: "idx_coupons_active_expiry" },
    ]),
    reviews.createIndexes([
      {
        key: { productId: 1, userId: 1 },
        unique: true,
        name: "idx_reviews_product_user_unique",
      },
      {
        key: { productId: 1, status: 1, createdAt: -1 },
        name: "idx_reviews_product_status_created",
      },
      { key: { status: 1, createdAt: -1 }, name: "idx_reviews_status_created" },
    ]),
    invLogs.createIndexes([
      { key: { productId: 1, createdAt: -1 }, name: "idx_inv_logs_product" },
      { key: { createdAt: -1 }, name: "idx_inv_logs_created_at" },
    ]),
    settings.createIndexes([
      { key: { key: 1 }, unique: true, name: "idx_store_settings_key_unique" },
    ]),
    notifications.createIndexes([
      {
        key: { dedupeKey: 1 },
        unique: true,
        name: "idx_admin_notifications_dedupe_unique",
      },
      {
        key: { isRead: 1, createdAt: -1 },
        name: "idx_admin_notifications_read_created",
      },
    ]),
  ]);

  adminIndexesEnsured = true;
}

/**
 * Ensures indexes for Phase 9 notification & email delivery collections:
 * `customerNotifications`, `notificationPreferences`, and `emailLogs`.
 */
export async function ensureNotificationIndexes(): Promise<void> {
  if (notificationIndexesEnsured) return;

  const [customerNotifications, prefs, emailLogs] = await Promise.all([
    getCollection<CustomerNotificationDocument>(
      COLLECTIONS.CUSTOMER_NOTIFICATIONS,
    ),
    getCollection<CustomerNotificationPreferencesDocument>(
      COLLECTIONS.NOTIFICATION_PREFERENCES,
    ),
    getCollection<EmailLogDocument>(COLLECTIONS.EMAIL_LOGS),
  ]);

  await Promise.all([
    customerNotifications.createIndexes([
      {
        key: { userId: 1, dedupeKey: 1 },
        unique: true,
        name: "idx_cust_notif_user_dedupe_unique",
      },
      {
        key: { userId: 1, isRead: 1, createdAt: -1 },
        name: "idx_cust_notif_user_read_created",
      },
      {
        key: { userId: 1, createdAt: -1 },
        name: "idx_cust_notif_user_created",
      },
    ]),
    prefs.createIndexes([
      {
        key: { userId: 1 },
        unique: true,
        name: "idx_notif_prefs_user_unique",
      },
    ]),
    emailLogs.createIndexes([
      {
        key: { dedupeKey: 1 },
        unique: true,
        name: "idx_email_logs_dedupe_unique",
      },
      {
        key: { status: 1, createdAt: -1 },
        name: "idx_email_logs_status_created",
      },
      {
        key: { orderNumber: 1 },
        name: "idx_email_logs_order_number",
      },
      {
        key: { createdAt: -1 },
        name: "idx_email_logs_created_at",
      },
    ]),
  ]);

  notificationIndexesEnsured = true;
}

/**
 * Ensures indexes for Phase 11 growth, retention, returns, abandoned carts,
 * FAQs, and customer support collections.
 */
export async function ensurePhase11Indexes(): Promise<void> {
  if (phase11IndexesEnsured) return;

  const [
    campaigns,
    loyaltyAccounts,
    loyaltyTx,
    returnsCol,
    abandonedReminders,
    faqs,
    tickets,
  ] = await Promise.all([
    getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS),
    getCollection<LoyaltyAccountDocument>(COLLECTIONS.LOYALTY_ACCOUNTS),
    getCollection<LoyaltyTransactionDocument>(COLLECTIONS.LOYALTY_TRANSACTIONS),
    getCollection<ReturnDocument>(COLLECTIONS.RETURNS),
    getCollection<AbandonedCartReminderDocument>(
      COLLECTIONS.ABANDONED_CART_REMINDERS,
    ),
    getCollection<FaqDocument>(COLLECTIONS.FAQS),
    getCollection<SupportTicketDocument>(COLLECTIONS.SUPPORT_TICKETS),
  ]);

  await Promise.all([
    campaigns.createIndexes([
      {
        key: { isActive: 1, startDate: 1, endDate: 1 },
        name: "idx_campaigns_active_window",
      },
      { key: { priority: -1, createdAt: -1 }, name: "idx_campaigns_priority" },
    ]),
    loyaltyAccounts.createIndexes([
      {
        key: { userId: 1 },
        unique: true,
        name: "idx_loyalty_accounts_user_unique",
      },
    ]),
    loyaltyTx.createIndexes([
      {
        key: { dedupeKey: 1 },
        unique: true,
        name: "idx_loyalty_tx_dedupe_unique",
      },
      { key: { userId: 1, createdAt: -1 }, name: "idx_loyalty_tx_user_created" },
    ]),
    returnsCol.createIndexes([
      {
        key: { returnNumber: 1 },
        unique: true,
        name: "idx_returns_number_unique",
      },
      { key: { userId: 1, createdAt: -1 }, name: "idx_returns_user_created" },
      { key: { orderNumber: 1 }, name: "idx_returns_order_number" },
      { key: { status: 1, createdAt: -1 }, name: "idx_returns_status_created" },
    ]),
    abandonedReminders.createIndexes([
      {
        key: { dedupeKey: 1 },
        unique: true,
        name: "idx_abandoned_dedupe_unique",
      },
      { key: { userId: 1, createdAt: -1 }, name: "idx_abandoned_user_created" },
    ]),
    faqs.createIndexes([
      {
        key: { isActive: 1, displayOrder: 1 },
        name: "idx_faqs_active_order",
      },
    ]),
    tickets.createIndexes([
      {
        key: { ticketNumber: 1 },
        unique: true,
        name: "idx_support_ticket_number_unique",
      },
      { key: { status: 1, createdAt: -1 }, name: "idx_support_status_created" },
      { key: { userId: 1, createdAt: -1 }, name: "idx_support_user_created" },
    ]),
  ]);

  phase11IndexesEnsured = true;
}

/**
 * Ensures indexes for Phase 14 multi-tenant stores, onboarding invites,
 * SaaS plans, audit logs, and centralized platform error monitoring.
 */
export async function ensurePhase14Indexes(): Promise<void> {
  if (phase14IndexesEnsured) return;

  const [stores, invites, plans, auditLogs, platformErrors] = await Promise.all([
    getCollection<StoreDocument>(COLLECTIONS.STORES),
    getCollection<OnboardingInviteDocument>(COLLECTIONS.ONBOARDING_INVITES),
    getCollection<SaasPlanDocument>(COLLECTIONS.SAAS_PLANS),
    getCollection<AuditLogDocument>(COLLECTIONS.AUDITLOGS),
    getCollection<PlatformErrorDocument>(COLLECTIONS.PLATFORM_ERRORS),
  ]);

  await Promise.all([
    stores.createIndexes([
      { key: { slug: 1 }, unique: true, name: "idx_stores_slug_unique" },
      { key: { isPrimary: 1 }, name: "idx_stores_is_primary" },
      { key: { status: 1, createdAt: -1 }, name: "idx_stores_status_created" },
      { key: { ownerUserId: 1 }, name: "idx_stores_owner_user" },
    ]),
    invites.createIndexes([
      {
        key: { tokenHash: 1 },
        unique: true,
        name: "idx_onboarding_token_hash_unique",
      },
      { key: { storeId: 1, createdAt: -1 }, name: "idx_onboarding_store_created" },
      { key: { status: 1, expiresAt: 1 }, name: "idx_onboarding_status_expiry" },
    ]),
    plans.createIndexes([
      { key: { code: 1 }, unique: true, name: "idx_saas_plans_code_unique" },
    ]),
    auditLogs.createIndexes([
      { key: { storeId: 1, createdAt: -1 }, name: "idx_auditlogs_store_created" },
      { key: { action: 1, createdAt: -1 }, name: "idx_auditlogs_action_created" },
      { key: { createdAt: -1 }, name: "idx_auditlogs_created_at" },
    ]),
    platformErrors.createIndexes([
      {
        key: { retryStatus: 1, createdAt: -1 },
        name: "idx_platform_errors_status_created",
      },
      { key: { source: 1, createdAt: -1 }, name: "idx_platform_errors_source" },
    ]),
  ]);

  phase14IndexesEnsured = true;
}
