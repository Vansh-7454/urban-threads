import "server-only";
import { MongoServerError, ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureNotificationIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import { customerNotificationsQuerySchema } from "@/lib/validators/notification";
import {
  serializeCustomerNotification,
  type CustomerNotificationDocument,
  type CustomerNotificationType,
  type SerializedCustomerNotification,
} from "@/types/notification";

export interface CustomerNotificationsListResult {
  notifications: SerializedCustomerNotification[];
  unreadCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Persists an idempotent customer-scoped notification in MongoDB using a unique
 * `(userId, dedupeKey)` index so repeated triggers never duplicate alerts.
 */
export async function emitCustomerNotification(params: {
  userIdHex: string;
  type: CustomerNotificationType;
  title: string;
  message: string;
  href: string;
  orderNumber?: string | null;
  dedupeKey: string;
}): Promise<void> {
  if (!isMongoConfigured() || !ObjectId.isValid(params.userIdHex)) return;

  try {
    await ensureNotificationIndexes();
    const col = await getCollection<CustomerNotificationDocument>(
      COLLECTIONS.CUSTOMER_NOTIFICATIONS,
    );

    await col.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(params.userIdHex),
      type: params.type,
      title: params.title,
      message: params.message,
      href: params.href,
      orderNumber: params.orderNumber ?? null,
      dedupeKey: params.dedupeKey,
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return;
    }
    console.error("[Customer Notifications] Failed to emit:", error);
  }
}

/**
 * Lists notifications belonging strictly to `authenticatedUserId`.
 */
export async function listCustomerNotifications(
  authenticatedUserId: string,
  rawQuery: unknown = {},
): Promise<CustomerNotificationsListResult> {
  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }

  if (!isMongoConfigured()) {
    return {
      notifications: [],
      unreadCount: 0,
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  const sanitized = sanitizeNoSqlPayload(rawQuery);
  const parsed = customerNotificationsQuerySchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid notifications query.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const query = parsed.data;
  const userId = new ObjectId(authenticatedUserId);

  await ensureNotificationIndexes();
  const col = await getCollection<CustomerNotificationDocument>(
    COLLECTIONS.CUSTOMER_NOTIFICATIONS,
  );

  const filter: Filter<CustomerNotificationDocument> = { userId };
  if (query.unreadOnly) {
    filter.isRead = false;
  }

  const [total, unreadCount, docs] = await Promise.all([
    col.countDocuments(filter),
    col.countDocuments({ userId, isRead: false }),
    col
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
  ]);

  return {
    notifications: docs.map(serializeCustomerNotification),
    unreadCount,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

/**
 * Marks a single notification read ONLY if it is owned by `authenticatedUserId`.
 */
export async function markCustomerNotificationRead(
  authenticatedUserId: string,
  rawNotificationId: string,
): Promise<{
  notification: SerializedCustomerNotification;
  unreadCount: number;
}> {
  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }

  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const idParsed = objectIdSchema.safeParse(rawNotificationId.trim());
  if (!idParsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid notification ID.", 400);
  }

  const userId = new ObjectId(authenticatedUserId);
  const notifId = new ObjectId(idParsed.data);

  await ensureNotificationIndexes();
  const col = await getCollection<CustomerNotificationDocument>(
    COLLECTIONS.CUSTOMER_NOTIFICATIONS,
  );
  const now = new Date();

  const updated = await col.findOneAndUpdate(
    { _id: notifId, userId },
    {
      $set: {
        isRead: true,
        readAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Notification not found.", 404);
  }

  const unreadCount = await col.countDocuments({ userId, isRead: false });

  return {
    notification: serializeCustomerNotification(updated),
    unreadCount,
  };
}

/**
 * Marks all unread notifications belonging to `authenticatedUserId` as read.
 */
export async function markAllCustomerNotificationsRead(
  authenticatedUserId: string,
): Promise<{ modifiedCount: number; unreadCount: number }> {
  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }

  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const userId = new ObjectId(authenticatedUserId);
  await ensureNotificationIndexes();
  const col = await getCollection<CustomerNotificationDocument>(
    COLLECTIONS.CUSTOMER_NOTIFICATIONS,
  );

  const res = await col.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );

  return {
    modifiedCount: res.modifiedCount,
    unreadCount: 0,
  };
}
