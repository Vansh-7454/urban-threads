import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS, DEFAULT_DB_NAME } from "@/config/database";
import {
  isEmailProviderConfigured,
  isMongoConfigured,
  isShiprocketConfigured,
} from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import { ensurePhase14Indexes } from "@/lib/db/indexes";
import { sendAndRecordEmail } from "@/lib/email/provider";
import { getCollection, pingDatabase } from "@/lib/mongodb";
import { redactSensitiveString, sanitizeAuditMetadata } from "@/lib/saas/redaction";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import { syncOrderCourierTracking } from "@/lib/services/shipping";
import { formatZodErrors } from "@/lib/validation";
import { reliabilityRetrySchema } from "@/lib/validators/saas";
import type { PublicUser } from "@/types/auth";
import { serializeEmailLog, type EmailLogDocument, type SerializedEmailLog } from "@/types/notification";
import {
  serializePlatformError,
  type PlatformErrorDocument,
  type PlatformErrorRetryStatus,
  type PlatformErrorSeverity,
  type PlatformErrorSource,
  type SerializedPlatformError,
} from "@/types/saas";

export interface RecordPlatformErrorInput {
  storeId?: ObjectId | null;
  source: PlatformErrorSource;
  severity?: PlatformErrorSeverity;
  operation: string;
  errorCode?: string | null;
  message: string;
  requestPath?: string | null;
  retryable?: boolean;
  retryKey?: string | null;
  retryPayload?: Record<string, unknown> | null;
}

/**
 * Records sanitized platform errors into `platformErrors` so super admins can
 * triage, monitor, and retry transient operational failures without exposing secrets.
 */
export async function recordPlatformError(
  input: RecordPlatformErrorInput,
): Promise<void> {
  if (!isMongoConfigured()) return;

  try {
    await ensurePhase14Indexes();
    const col = await getCollection<PlatformErrorDocument>(
      COLLECTIONS.PLATFORM_ERRORS,
    );
    const now = new Date();
    await col.insertOne({
      _id: new ObjectId(),
      storeId: input.storeId ?? null,
      source: input.source,
      severity: input.severity ?? "error",
      operation: input.operation.slice(0, 120),
      errorCode: input.errorCode ?? null,
      message: redactSensitiveString(input.message),
      requestPath: input.requestPath ? input.requestPath.slice(0, 200) : null,
      retryable: Boolean(input.retryable),
      retryKey: input.retryKey ?? null,
      retryPayload: sanitizeAuditMetadata(input.retryPayload ?? null),
      retryStatus: "OPEN",
      attempts: 1,
      lastError: null,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    });
  } catch (err) {
    console.error("[Reliability] Failed to persist platform error log:", err);
  }
}

export async function getPublicHealthStatus(): Promise<{
  app: string;
  status: "ok" | "degraded";
  timestamp: string;
  database: {
    configured: boolean;
    connected: boolean;
    latencyMs: number | null;
  };
  integrations: {
    emailConfigured: boolean;
    shiprocketConfigured: boolean;
  };
}> {
  const configured = isMongoConfigured();
  let connected = false;
  let latencyMs: number | null = null;

  if (configured) {
    const start = Date.now();
    try {
      connected = await pingDatabase();
      latencyMs = Date.now() - start;
    } catch {
      connected = false;
      latencyMs = Date.now() - start;
    }
  }

  return {
    app: SITE_CONFIG.name,
    status: !configured || connected ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    database: {
      configured,
      connected,
      latencyMs,
    },
    integrations: {
      emailConfigured: isEmailProviderConfigured(),
      shiprocketConfigured: isShiprocketConfigured(),
    },
  };
}

export async function getDetailedPlatformHealthReport(params?: {
  status?: PlatformErrorRetryStatus;
  limit?: number;
}): Promise<{
  health: Awaited<ReturnType<typeof getPublicHealthStatus>> & {
    databaseName: string;
  };
  counters: {
    openErrors: number;
    retriedErrors: number;
    resolvedErrors: number;
    failedEmails: number;
    skippedEmails: number;
    sentEmails: number;
  };
  recentErrors: SerializedPlatformError[];
  failedEmailLogs: SerializedEmailLog[];
}> {
  const health = await getPublicHealthStatus();
  const databaseName = process.env.MONGODB_DB?.trim() || DEFAULT_DB_NAME;

  if (!isMongoConfigured()) {
    return {
      health: { ...health, databaseName },
      counters: {
        openErrors: 0,
        retriedErrors: 0,
        resolvedErrors: 0,
        failedEmails: 0,
        skippedEmails: 0,
        sentEmails: 0,
      },
      recentErrors: [],
      failedEmailLogs: [],
    };
  }

  await ensurePhase14Indexes();
  const [errorsCol, emailCol] = await Promise.all([
    getCollection<PlatformErrorDocument>(COLLECTIONS.PLATFORM_ERRORS),
    getCollection<EmailLogDocument>(COLLECTIONS.EMAIL_LOGS),
  ]);

  const errorFilter: Filter<PlatformErrorDocument> = {};
  if (params?.status) errorFilter.retryStatus = params.status;
  const safeLimit = Math.min(100, Math.max(1, params?.limit ?? 30));

  const [
    openErrors,
    retriedErrors,
    resolvedErrors,
    failedEmails,
    skippedEmails,
    sentEmails,
    errorDocs,
    failedEmailDocs,
  ] = await Promise.all([
    errorsCol.countDocuments({ retryStatus: "OPEN" }),
    errorsCol.countDocuments({ retryStatus: "RETRIED" }),
    errorsCol.countDocuments({ retryStatus: "RESOLVED" }),
    emailCol.countDocuments({ status: "FAILED" }),
    emailCol.countDocuments({ status: "SKIPPED_UNCONFIGURED" }),
    emailCol.countDocuments({ status: "SENT" }),
    errorsCol.find(errorFilter).sort({ createdAt: -1 }).limit(safeLimit).toArray(),
    emailCol
      .find({ status: { $in: ["FAILED", "SKIPPED_UNCONFIGURED"] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray(),
  ]);

  return {
    health: { ...health, databaseName },
    counters: {
      openErrors,
      retriedErrors,
      resolvedErrors,
      failedEmails,
      skippedEmails,
      sentEmails,
    },
    recentErrors: errorDocs.map(serializePlatformError),
    failedEmailLogs: failedEmailDocs.map(serializeEmailLog),
  };
}

/**
 * Safely retries a failed operational event or failed email delivery with
 * atomic attempt/status locks to prevent duplicate execution.
 */
export async function retryPlatformOperation(
  superAdmin: PublicUser,
  rawInput: unknown,
): Promise<{
  ok: boolean;
  kind: "platform_error" | "email_log";
  status: string;
  message: string;
}> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is required.", 503);
  }

  const parsed = reliabilityRetrySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid retry request.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const { kind, id, markResolvedOnly } = parsed.data;
  if (!ObjectId.isValid(id)) {
    throw new ServiceError("BAD_REQUEST", "Invalid record ID.", 400);
  }

  await ensurePhase14Indexes();
  const objectId = new ObjectId(id);

  if (kind === "platform_error") {
    const col = await getCollection<PlatformErrorDocument>(
      COLLECTIONS.PLATFORM_ERRORS,
    );
    const now = new Date();

    if (markResolvedOnly) {
      const resolved = await col.findOneAndUpdate(
        { _id: objectId },
        {
          $set: {
            retryStatus: "RESOLVED",
            resolvedAt: now,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );
      if (!resolved) {
        throw new ServiceError("NOT_FOUND", "Error record not found.", 404);
      }
      await recordAuditLog({
        storeId: resolved.storeId,
        actor: superAdmin,
        action: "RELIABILITY_RETRY",
        resourceType: "platformError",
        resourceId: id,
        summary: `Marked platform error "${resolved.operation}" resolved`,
      });
      return {
        ok: true,
        kind,
        status: "RESOLVED",
        message: "Error record marked as resolved.",
      };
    }

    const claimed = await col.findOneAndUpdate(
      { _id: objectId, retryStatus: "OPEN", attempts: { $lt: 4 } },
      { $inc: { attempts: 1 }, $set: { retryStatus: "RETRIED", updatedAt: now } },
      { returnDocument: "before" },
    );

    if (!claimed) {
      throw new ServiceError(
        "CONFLICT",
        "Error record is already resolved, retried, or exceeded max attempts.",
        409,
      );
    }

    if (
      claimed.operation === "SYNC_SHIPROCKET_TRACKING" &&
      typeof claimed.retryPayload?.orderNumber === "string"
    ) {
      try {
        await syncOrderCourierTracking(
          superAdmin,
          claimed.retryPayload.orderNumber,
        );
        await col.updateOne(
          { _id: objectId },
          {
            $set: {
              retryStatus: "RESOLVED",
              resolvedAt: new Date(),
              lastError: null,
              updatedAt: new Date(),
            },
          },
        );
        return {
          ok: true,
          kind,
          status: "RESOLVED",
          message: "Courier tracking retry succeeded.",
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Shipping retry failed.";
        await col.updateOne(
          { _id: objectId },
          {
            $set: {
              retryStatus: "OPEN",
              lastError: redactSensitiveString(msg),
              updatedAt: new Date(),
            },
          },
        );
        throw err;
      }
    }

    await recordAuditLog({
      storeId: claimed.storeId,
      actor: superAdmin,
      action: "RELIABILITY_RETRY",
      resourceType: "platformError",
      resourceId: id,
      summary: `Executed bounded retry for ${claimed.operation}`,
    });

    return {
      ok: true,
      kind,
      status: "RETRIED",
      message: "Operation retry recorded.",
    };
  }

  // kind === "email_log"
  if (!isEmailProviderConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Email provider (RESEND_API_KEY + EMAIL_FROM) is not configured yet.",
      503,
    );
  }

  const emailCol = await getCollection<EmailLogDocument>(COLLECTIONS.EMAIL_LOGS);
  const locked = await emailCol.findOneAndUpdate(
    {
      _id: objectId,
      status: { $in: ["FAILED", "SKIPPED_UNCONFIGURED"] },
      attempts: { $lt: 4 },
    },
    { $inc: { attempts: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!locked) {
    throw new ServiceError(
      "CONFLICT",
      "Email log cannot be retried (already sent or retry cap reached).",
      409,
    );
  }

  const outcome = await sendAndRecordEmail({
    dedupeKey: `${locked.dedupeKey}:retry:${locked.attempts}`,
    template: locked.template,
    category: locked.category,
    to: locked.recipientEmail,
    subject: locked.subject,
    html: `<p>${locked.subject}</p>`,
    text: locked.subject,
    userIdHex: locked.userId ? locked.userId.toHexString() : null,
    orderNumber: locked.orderNumber,
  });

  await recordAuditLog({
    storeId: locked.storeId ?? null,
    actor: superAdmin,
    action: "RELIABILITY_RETRY",
    resourceType: "emailLog",
    resourceId: id,
    summary: `Retried email delivery (${locked.template}) to ${locked.recipientEmail}: ${outcome.status}`,
  });

  return {
    ok: outcome.sent,
    kind,
    status: outcome.status,
    message: outcome.sent
      ? "Email delivery retry succeeded."
      : outcome.errorMessage ?? "Email retry failed.",
  };
}
