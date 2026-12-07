import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureAdminManagementIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { markNotificationsSchema } from "@/lib/validators/admin";
import {
  serializeAdminNotification,
  type AdminNotificationDocument,
  type AdminNotificationType,
  type SerializedAdminNotification,
} from "@/types/admin";

/**
 * Records a real application event notification for store administrators.
 * Uses a unique `dedupeKey` index so identical events never produce duplicate
 * notifications, and swallows non-critical logging failures so customer flows
 * never fail due to notification persistence.
 */
export async function emitAdminNotification(params: {
  type: AdminNotificationType;
  title: string;
  message: string;
  href: string;
  dedupeKey: string;
}): Promise<void> {
  if (!isMongoConfigured()) return;

  try {
    await ensureAdminManagementIndexes();
    const col = await getCollection<AdminNotificationDocument>(
      COLLECTIONS.ADMIN_NOTIFICATIONS,
    );

    await col.insertOne({
      _id: new ObjectId(),
      type: params.type,
      title: params.title,
      message: params.message,
      href: params.href,
      dedupeKey: params.dedupeKey,
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    });
  } catch (error) {
    // Ignore duplicate dedupeKey (code 11000) cleanly
    if (error instanceof MongoServerError && error.code === 11000) {
      return;
    }
    console.error("[Admin Notifications] Failed to emit notification:", error);
  }
}

/**
 * Clears an existing stock-alert dedupe notification key when an item is
 * restocked above threshold so a future stock drop can alert admins again.
 */
export async function clearStockAlertNotificationDedupe(
  productIdHex: string,
): Promise<void> {
  if (!isMongoConfigured()) return;
  try {
    const col = await getCollection<AdminNotificationDocument>(
      COLLECTIONS.ADMIN_NOTIFICATIONS,
    );
    await col.deleteMany({
      dedupeKey: {
        $in: [`stock_out:${productIdHex}`, `stock_low:${productIdHex}`],
      },
      isRead: true,
    });
  } catch {
    // Ignore cleanup errors
  }
}

export async function listAdminNotifications(limit = 25): Promise<{
  notifications: SerializedAdminNotification[];
  unreadCount: number;
}> {
  if (!isMongoConfigured()) {
    return { notifications: [], unreadCount: 0 };
  }

  await ensureAdminManagementIndexes();
  const col = await getCollection<AdminNotificationDocument>(
    COLLECTIONS.ADMIN_NOTIFICATIONS,
  );

  const safeLimit = Math.min(50, Math.max(1, limit));
  const [docs, unreadCount] = await Promise.all([
    col.find({}).sort({ createdAt: -1 }).limit(safeLimit).toArray(),
    col.countDocuments({ isRead: false }),
  ]);

  return {
    notifications: docs.map(serializeAdminNotification),
    unreadCount,
  };
}

export async function markAdminNotificationsRead(rawInput: unknown): Promise<{
  notifications: SerializedAdminNotification[];
  unreadCount: number;
}> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "MongoDB is not configured.",
      503,
    );
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = markNotificationsSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid notification update request.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensureAdminManagementIndexes();
  const col = await getCollection<AdminNotificationDocument>(
    COLLECTIONS.ADMIN_NOTIFICATIONS,
  );
  const now = new Date();

  if (parsed.data.markAll) {
    await col.updateMany(
      { isRead: false },
      { $set: { isRead: true, readAt: now } },
    );
  } else if (parsed.data.notificationId) {
    await col.updateOne(
      { _id: new ObjectId(parsed.data.notificationId) },
      { $set: { isRead: true, readAt: now } },
    );
  }

  return listAdminNotifications(25);
}
