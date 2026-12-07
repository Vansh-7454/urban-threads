import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureNotificationIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { updateNotificationPreferencesSchema } from "@/lib/validators/notification";
import {
  serializeNotificationPreferences,
  type CustomerNotificationPreferencesDocument,
  type SerializedNotificationPreferences,
} from "@/types/notification";

function toUserObjectId(userIdHex: string): ObjectId {
  if (!ObjectId.isValid(userIdHex)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid customer identity.", 401);
  }
  return new ObjectId(userIdHex);
}

/**
 * Returns a customer's communication preferences. Essential transactional
 * order/security emails are always enabled; optional promotional channels
 * default strictly to `false` (opt-in consent required).
 */
export async function getCustomerNotificationPreferences(
  userIdHex: string,
): Promise<SerializedNotificationPreferences> {
  if (!isMongoConfigured()) {
    return serializeNotificationPreferences(null);
  }

  const userId = toUserObjectId(userIdHex);
  await ensureNotificationIndexes();
  const col = await getCollection<CustomerNotificationPreferencesDocument>(
    COLLECTIONS.NOTIFICATION_PREFERENCES,
  );
  const doc = await col.findOne({ userId });
  return serializeNotificationPreferences(doc);
}

/**
 * Updates optional promotional notification preferences for an authenticated
 * customer while preserving essential transactional order/security emails.
 */
export async function updateCustomerNotificationPreferences(
  userIdHex: string,
  rawInput: unknown,
): Promise<SerializedNotificationPreferences> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Notification preferences require MongoDB configuration.",
      503,
    );
  }

  const userId = toUserObjectId(userIdHex);
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = updateNotificationPreferencesSchema.safeParse(sanitized);

  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid notification preferences.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensureNotificationIndexes();
  const col = await getCollection<CustomerNotificationPreferencesDocument>(
    COLLECTIONS.NOTIFICATION_PREFERENCES,
  );

  const existing = await col.findOne({ userId });
  const now = new Date();
  const data = parsed.data;

  const unsubscribeAll = Boolean(data.unsubscribeAllMarketing);
  const promotionalEmails = unsubscribeAll
    ? false
    : (data.promotionalEmails ?? existing?.promotionalEmails ?? false);
  const newCollectionAlerts = unsubscribeAll
    ? false
    : (data.newCollectionAlerts ?? existing?.newCollectionAlerts ?? false);
  const stockAndWishlistAlerts = unsubscribeAll
    ? false
    : (data.stockAndWishlistAlerts ?? existing?.stockAndWishlistAlerts ?? false);

  const anyMarketingEnabled =
    promotionalEmails || newCollectionAlerts || stockAndWishlistAlerts;

  const updated = await col.findOneAndUpdate(
    { userId },
    {
      $set: {
        promotionalEmails,
        newCollectionAlerts,
        stockAndWishlistAlerts,
        marketingConsentUpdatedAt: anyMarketingEnabled
          ? now
          : (existing?.marketingConsentUpdatedAt ?? null),
        unsubscribedAllMarketingAt: !anyMarketingEnabled
          ? now
          : (existing?.unsubscribedAllMarketingAt ?? null),
        updatedAt: now,
      },
      $setOnInsert: {
        userId,
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  return serializeNotificationPreferences(updated);
}

/**
 * Checks whether a customer has explicitly opted in to promotional emails
 * and has not subsequently unsubscribed from all marketing.
 */
export async function canSendPromotionalEmail(
  userIdHex: string,
): Promise<boolean> {
  if (!isMongoConfigured() || !ObjectId.isValid(userIdHex)) {
    return false;
  }

  try {
    await ensureNotificationIndexes();
    const col = await getCollection<CustomerNotificationPreferencesDocument>(
      COLLECTIONS.NOTIFICATION_PREFERENCES,
    );
    const doc = await col.findOne({ userId: new ObjectId(userIdHex) });
    if (!doc) return false;
    return Boolean(doc.promotionalEmails);
  } catch {
    return false;
  }
}
