import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import {
  getAppUrl,
  isEmailProviderConfigured,
  isMongoConfigured,
} from "@/config/env";
import { ensurePhase11Indexes } from "@/lib/db/indexes";
import { sendAndRecordEmail } from "@/lib/email/provider";
import { buildAbandonedCartEmailTemplate } from "@/lib/email/templates/abandoned-cart";
import { getCollection } from "@/lib/mongodb";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { sendAbandonedCartSchema } from "@/lib/validators/phase11";
import type { UserDocument } from "@/types/auth";
import type { CartDocument } from "@/types/cart";
import type { CustomerNotificationPreferencesDocument } from "@/types/notification";
import type { OrderDocument } from "@/types/order";
import type {
  AbandonedCartReminderDocument,
  AdminAbandonedCartRow,
} from "@/types/phase11";

export interface AdminAbandonedCartsOverview {
  thresholdHours: number;
  emailProviderConfigured: boolean;
  stats: {
    totalAbandonedCarts: number;
    potentialRecoveryValue: number;
    consentedCartsCount: number;
    remindersSentCount: number;
    readyToSendCount: number;
  };
  carts: AdminAbandonedCartRow[];
}

export interface DispatchAbandonedCartResult {
  emailProviderConfigured: boolean;
  attemptedCount: number;
  sentCount: number;
  skippedDuplicateCount: number;
  skippedNoConsentCount: number;
  failedCount: number;
  message: string;
}

export async function getAdminAbandonedCarts(
  overrideThresholdHours?: number,
): Promise<AdminAbandonedCartsOverview> {
  const settings = await getStoreSettings();
  const thresholdHours =
    overrideThresholdHours ?? settings.abandonedCartThresholdHours;
  const emailProviderConfigured = isEmailProviderConfigured();

  if (!isMongoConfigured()) {
    return {
      thresholdHours,
      emailProviderConfigured,
      stats: {
        totalAbandonedCarts: 0,
        potentialRecoveryValue: 0,
        consentedCartsCount: 0,
        remindersSentCount: 0,
        readyToSendCount: 0,
      },
      carts: [],
    };
  }

  await ensurePhase11Indexes();
  const now = Date.now();
  const cutoff = new Date(now - thresholdHours * 3600 * 1000);

  const [cartsCol, usersCol, prefsCol, ordersCol, remindersCol] =
    await Promise.all([
      getCollection<CartDocument>(COLLECTIONS.CARTS),
      getCollection<UserDocument>(COLLECTIONS.USERS),
      getCollection<CustomerNotificationPreferencesDocument>(
        COLLECTIONS.NOTIFICATION_PREFERENCES,
      ),
      getCollection<OrderDocument>(COLLECTIONS.ORDERS),
      getCollection<AbandonedCartReminderDocument>(
        COLLECTIONS.ABANDONED_CART_REMINDERS,
      ),
    ]);

  const staleCarts = await cartsCol
    .find({
      "items.0": { $exists: true },
      updatedAt: { $lte: cutoff },
    })
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray();

  if (staleCarts.length === 0) {
    return {
      thresholdHours,
      emailProviderConfigured,
      stats: {
        totalAbandonedCarts: 0,
        potentialRecoveryValue: 0,
        consentedCartsCount: 0,
        remindersSentCount: await remindersCol.countDocuments({
          status: "SENT",
        }),
        readyToSendCount: 0,
      },
      carts: [],
    };
  }

  const userIds = staleCarts.map((c) => c.userId);
  const dedupeKeys = staleCarts.map(
    (c) => `${c._id.toHexString()}:${c.updatedAt.getTime()}`,
  );

  const [users, prefs, recentOrders, existingReminders, remindersSentCount] =
    await Promise.all([
      usersCol
        .find({ _id: { $in: userIds }, isActive: true, role: "customer" })
        .toArray(),
      prefsCol.find({ userId: { $in: userIds } }).toArray(),
      ordersCol
        .find(
          { userId: { $in: userIds }, orderStatus: { $ne: "CANCELLED" } },
          { projection: { userId: 1, createdAt: 1 } },
        )
        .sort({ createdAt: -1 })
        .toArray(),
      remindersCol
        .find({ dedupeKey: { $in: dedupeKeys } })
        .sort({ createdAt: -1 })
        .toArray(),
      remindersCol.countDocuments({ status: "SENT" }),
    ]);

  const userById = new Map<string, UserDocument>();
  for (const u of users) userById.set(u._id.toHexString(), u);

  const prefByUserId = new Map<string, CustomerNotificationPreferencesDocument>();
  for (const p of prefs) prefByUserId.set(p.userId.toHexString(), p);

  const latestOrderByUser = new Map<string, Date>();
  for (const o of recentOrders) {
    const uid = o.userId.toHexString();
    const prev = latestOrderByUser.get(uid);
    if (!prev || o.createdAt > prev) {
      latestOrderByUser.set(uid, o.createdAt);
    }
  }

  const reminderByDedupe = new Map<string, AbandonedCartReminderDocument>();
  for (const r of existingReminders) {
    if (!reminderByDedupe.has(r.dedupeKey)) {
      reminderByDedupe.set(r.dedupeKey, r);
    }
  }

  const rows: AdminAbandonedCartRow[] = [];
  for (const cart of staleCarts) {
    const uid = cart.userId.toHexString();
    const user = userById.get(uid);
    if (!user) continue;

    // If the customer already placed a non-cancelled order after this cart update, ignore it
    const latestOrderDate = latestOrderByUser.get(uid);
    if (latestOrderDate && latestOrderDate.getTime() >= cart.updatedAt.getTime()) {
      continue;
    }

    const pref = prefByUserId.get(uid);
    const hasMarketingConsent = Boolean(pref?.promotionalEmails);

    const dedupeKey = `${cart._id.toHexString()}:${cart.updatedAt.getTime()}`;
    const reminder = reminderByDedupe.get(dedupeKey) ?? null;

    const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);
    const cartValue = cart.items.reduce(
      (sum, i) => sum + i.priceAtAdd * i.quantity,
      0,
    );

    rows.push({
      cartId: cart._id.toHexString(),
      userId: uid,
      customerName: user.fullName,
      customerEmail: user.email,
      itemCount,
      cartValue: Math.round(cartValue),
      previewItems: cart.items.slice(0, 4).map((i) => ({
        productName: i.productName,
        selectedSize: i.selectedSize,
        selectedColor: i.selectedColor,
        quantity: i.quantity,
      })),
      lastActivityAt: cart.updatedAt.toISOString(),
      inactiveHours: Math.max(
        1,
        Math.floor((now - cart.updatedAt.getTime()) / (3600 * 1000)),
      ),
      hasMarketingConsent,
      reminderAlreadySentForSnapshot: reminder?.status === "SENT",
      lastReminderStatus: reminder?.status ?? null,
      lastReminderAt: reminder?.sentAt
        ? reminder.sentAt.toISOString()
        : reminder
          ? reminder.createdAt.toISOString()
          : null,
    });
  }

  const potentialRecoveryValue = rows.reduce((s, r) => s + r.cartValue, 0);
  const consentedCartsCount = rows.filter((r) => r.hasMarketingConsent).length;
  const readyToSendCount = rows.filter(
    (r) => r.hasMarketingConsent && !r.reminderAlreadySentForSnapshot,
  ).length;

  return {
    thresholdHours,
    emailProviderConfigured,
    stats: {
      totalAbandonedCarts: rows.length,
      potentialRecoveryValue,
      consentedCartsCount,
      remindersSentCount,
      readyToSendCount,
    },
    carts: rows,
  };
}

export async function dispatchAbandonedCartReminders(
  rawInput: unknown,
): Promise<DispatchAbandonedCartResult> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Abandoned cart recovery requires MongoDB configuration.",
      503,
    );
  }

  const sanitized = sanitizeNoSqlPayload(rawInput ?? {});
  const parsed = sendAbandonedCartSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid recovery dispatch payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  if (!isEmailProviderConfigured()) {
    return {
      emailProviderConfigured: false,
      attemptedCount: 0,
      sentCount: 0,
      skippedDuplicateCount: 0,
      skippedNoConsentCount: 0,
      failedCount: 0,
      message:
        "Email provider (RESEND_API_KEY) is not configured. Configure email credentials in .env.local before dispatching recovery emails.",
    };
  }

  const overview = await getAdminAbandonedCarts(parsed.data.thresholdHours);
  const targetUserIdSet = parsed.data.userIds?.length
    ? new Set(parsed.data.userIds)
    : null;

  const candidates = targetUserIdSet
    ? overview.carts.filter((c) => targetUserIdSet.has(c.userId))
    : overview.carts;

  const remindersCol = await getCollection<AbandonedCartReminderDocument>(
    COLLECTIONS.ABANDONED_CART_REMINDERS,
  );
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const appUrl = getAppUrl();

  let attemptedCount = 0;
  let sentCount = 0;
  let skippedDuplicateCount = 0;
  let skippedNoConsentCount = 0;
  let failedCount = 0;

  for (const row of candidates) {
    if (!row.hasMarketingConsent) {
      skippedNoConsentCount += 1;
      continue;
    }

    if (row.reminderAlreadySentForSnapshot) {
      skippedDuplicateCount += 1;
      continue;
    }

    const cartDoc = await cartsCol.findOne({ _id: new ObjectId(row.cartId) });
    if (!cartDoc || cartDoc.items.length === 0) continue;

    const dedupeKey = `${cartDoc._id.toHexString()}:${cartDoc.updatedAt.getTime()}`;
    const existingReminder = await remindersCol.findOne({
      dedupeKey,
      status: "SENT",
    });
    if (existingReminder) {
      skippedDuplicateCount += 1;
      continue;
    }

    attemptedCount += 1;
    const tpl = buildAbandonedCartEmailTemplate({
      customerName: row.customerName,
      items: cartDoc.items.map((item) => ({
        name: item.productName,
        size: item.selectedSize,
        color: item.selectedColor,
        quantity: item.quantity,
        unitPrice: item.priceAtAdd,
      })),
      subtotal: row.cartValue,
      cartUrl: `${appUrl}/cart`,
      preferencesUrl: `${appUrl}/account/notifications`,
    });

    const outcome = await sendAndRecordEmail({
      dedupeKey: `abandoned-cart:${dedupeKey}`,
      template: "abandoned-cart",
      category: "promotional",
      to: row.customerEmail,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      userIdHex: row.userId,
    });

    const mappedStatus: AbandonedCartReminderDocument["status"] = outcome.sent
      ? "SENT"
      : outcome.status === "BLOCKED_UNSUBSCRIBED"
        ? "BLOCKED_UNSUBSCRIBED"
        : outcome.status === "SKIPPED_UNCONFIGURED"
          ? "SKIPPED_UNCONFIGURED"
          : "FAILED";

    const now = new Date();
    try {
      await remindersCol.updateOne(
        { dedupeKey },
        {
          $set: {
            cartId: cartDoc._id,
            userId: cartDoc.userId,
            recipientEmail: row.customerEmail,
            cartUpdatedAtSnapshot: cartDoc.updatedAt,
            itemCount: row.itemCount,
            cartValue: row.cartValue,
            status: mappedStatus,
            errorMessage: outcome.errorMessage,
            sentAt: outcome.sent ? now : null,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            dedupeKey,
            createdAt: now,
          },
        },
        { upsert: true },
      );
    } catch (err) {
      if (!(err instanceof MongoServerError && err.code === 11000)) {
        throw err;
      }
    }

    if (outcome.sent) {
      sentCount += 1;
    } else if (outcome.status === "BLOCKED_UNSUBSCRIBED") {
      skippedNoConsentCount += 1;
    } else if (!outcome.duplicateSkipped) {
      failedCount += 1;
    } else {
      skippedDuplicateCount += 1;
    }
  }

  return {
    emailProviderConfigured: true,
    attemptedCount,
    sentCount,
    skippedDuplicateCount,
    skippedNoConsentCount,
    failedCount,
    message:
      sentCount > 0
        ? `Sent ${sentCount} abandoned-cart recovery email(s).`
        : "No recovery emails were dispatched.",
  };
}
