import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensurePhase14Indexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { redactSensitiveString, sanitizeAuditMetadata } from "@/lib/saas/redaction";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors } from "@/lib/validation";
import { auditLogQuerySchema } from "@/lib/validators/saas";
import { escapeRegex } from "@/lib/validators/catalog";
import type { UserRole } from "@/types";
import type { PublicUser } from "@/types/auth";
import {
  serializeAuditLog,
  type AuditAction,
  type AuditLogDocument,
  type SerializedAuditLog,
} from "@/types/saas";

export interface RecordAuditLogInput {
  storeId?: ObjectId | null;
  storeName?: string | null;
  actor: Pick<PublicUser, "id" | "email" | "fullName" | "role"> | {
    id: string;
    email: string;
    fullName: string;
    role: UserRole | "system";
  };
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

/**
 * Writes an audit trail entry to `auditlogs`. Redacts sensitive fields before
 * persisting and never throws so audit logging cannot disrupt primary writes.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  if (!isMongoConfigured()) return;

  try {
    await ensurePhase14Indexes();
    const col = await getCollection<AuditLogDocument>(COLLECTIONS.AUDITLOGS);
    await col.insertOne({
      _id: new ObjectId(),
      storeId: input.storeId ?? null,
      storeName: input.storeName ?? null,
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      actorName: input.actor.fullName,
      actorRole: input.actor.role,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      summary: redactSensitiveString(input.summary).slice(0, 320),
      metadata: sanitizeAuditMetadata(input.metadata ?? null),
      ipAddress: input.ipAddress ?? null,
      createdAt: new Date(),
    });
  } catch (error) {
    console.error("[Audit] Failed to persist audit log entry:", error);
  }
}

export interface AuditLogListResult {
  logs: SerializedAuditLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Lists audit logs with role-based scope:
 * - Store owners (`admin`) are strictly restricted to their own `storeId`.
 * - Super admins (`super_admin`) can view across all stores and filter optionally.
 */
export async function listAuditLogs(
  viewer: { role: UserRole; storeId: ObjectId | null },
  rawQuery: unknown,
): Promise<AuditLogListResult> {
  const parsed = auditLogQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid audit log filter parameters.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const { page, limit, search, action, storeId, actorRole } = parsed.data;
  if (!isMongoConfigured()) {
    return { logs: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  await ensurePhase14Indexes();
  const col = await getCollection<AuditLogDocument>(COLLECTIONS.AUDITLOGS);
  const filter: Filter<AuditLogDocument> = {};

  if (viewer.role === "admin") {
    if (!viewer.storeId) {
      throw new ServiceError(
        "FORBIDDEN",
        "Store context required to view audit logs.",
        403,
      );
    }
    filter.storeId = viewer.storeId;
  } else if (storeId && ObjectId.isValid(storeId)) {
    filter.storeId = new ObjectId(storeId);
  }

  if (action) filter.action = action;
  if (actorRole) filter.actorRole = actorRole;

  if (search && search.length > 0) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { summary: regex },
      { actorEmail: regex },
      { actorName: regex },
      { resourceType: regex },
      { resourceId: regex },
    ];
  }

  const total = await col.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);

  const docs = await col
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((safePage - 1) * limit)
    .limit(limit)
    .toArray();

  return {
    logs: docs.map(serializeAuditLog),
    pagination: { page: safePage, limit, total, totalPages },
  };
}
