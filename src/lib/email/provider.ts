import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import {
  getEmailEnv,
  isEmailProviderConfigured,
  isMongoConfigured,
} from "@/config/env";
import { ensureNotificationIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { canSendPromotionalEmail } from "@/lib/notifications/preferences";
import { recordPlatformError } from "@/lib/services/reliability";
import { emailSchema } from "@/lib/validation";
import {
  serializeEmailLog,
  type EmailCategory,
  type EmailDeliveryStatus,
  type EmailLogDocument,
  type EmailTemplateName,
  type SerializedEmailLog,
} from "@/types/notification";

export interface SendEmailRequest {
  dedupeKey: string;
  template: EmailTemplateName;
  category: EmailCategory;
  to: string;
  subject: string;
  html: string;
  text: string;
  userIdHex?: string | null;
  orderNumber?: string | null;
}

export interface SendEmailOutcome {
  sent: boolean;
  configured: boolean;
  duplicateSkipped: boolean;
  status: EmailDeliveryStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
}

function sanitizeProviderError(message: string): string {
  return message
    .replace(/re_[a-zA-Z0-9_-]{8,}/g, "[REDACTED_KEY]")
    .replace(/token=[a-zA-Z0-9._-]+/gi, "token=[REDACTED]")
    .slice(0, 240);
}

/**
 * Dispatches an email through the configured provider (Resend HTTPS API) with:
 * - Strict recipient email validation
 * - Promotional consent enforcement (`category === "promotional"`)
 * - MongoDB `emailLogs` persistence + unique `dedupeKey` idempotency guard
 * - Graceful error handling that never simulates successful delivery
 */
export async function sendAndRecordEmail(
  request: SendEmailRequest,
): Promise<SendEmailOutcome> {
  const emailEnv = getEmailEnv();
  const configured = Boolean(emailEnv);
  const normalizedRecipient = request.to.trim().toLowerCase();
  const emailValid = emailSchema.safeParse(normalizedRecipient).success;
  const mongoReady = isMongoConfigured();
  const userObjectId =
    request.userIdHex && ObjectId.isValid(request.userIdHex)
      ? new ObjectId(request.userIdHex)
      : null;

  const now = new Date();
  let logId: ObjectId | null = null;
  let logsCol: Awaited<ReturnType<typeof getCollection<EmailLogDocument>>> | null =
    null;

  if (mongoReady) {
    try {
      await ensureNotificationIndexes();
      logsCol = await getCollection<EmailLogDocument>(COLLECTIONS.EMAIL_LOGS);
      logId = new ObjectId();
      await logsCol.insertOne({
        _id: logId,
        dedupeKey: request.dedupeKey,
        template: request.template,
        category: request.category,
        recipientEmail: emailValid ? normalizedRecipient : "invalid-email",
        userId: userObjectId,
        orderNumber: request.orderNumber ?? null,
        subject: request.subject.slice(0, 200),
        provider: "resend",
        status: "PENDING",
        providerMessageId: null,
        errorMessage: null,
        attempts: 1,
        createdAt: now,
        sentAt: null,
        updatedAt: now,
      });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        return {
          sent: false,
          configured,
          duplicateSkipped: true,
          status: "PENDING",
          providerMessageId: null,
          errorMessage: "Duplicate notification event skipped cleanly.",
        };
      }
      console.error("[Email] Failed to write emailLog pre-send record:", error);
      logId = null;
    }
  }

  async function finalizeLog(
    status: EmailDeliveryStatus,
    providerMessageId: string | null,
    errorMessage: string | null,
  ): Promise<void> {
    if (!logsCol || !logId) return;
    try {
      const doneAt = new Date();
      await logsCol.updateOne(
        { _id: logId },
        {
          $set: {
            status,
            providerMessageId,
            errorMessage: errorMessage
              ? sanitizeProviderError(errorMessage)
              : null,
            sentAt: status === "SENT" ? doneAt : null,
            updatedAt: doneAt,
          },
        },
      );
    } catch (err) {
      console.error("[Email] Failed to finalize emailLog status:", err);
    }
  }

  // 1. Validate recipient email address
  if (!emailValid) {
    const msg = "Invalid recipient email address.";
    await finalizeLog("INVALID_RECIPIENT", null, msg);
    return {
      sent: false,
      configured,
      duplicateSkipped: false,
      status: "INVALID_RECIPIENT",
      providerMessageId: null,
      errorMessage: msg,
    };
  }

  // 2. Respect promotional opt-in consent before any marketing send
  if (request.category === "promotional") {
    const allowed = request.userIdHex
      ? await canSendPromotionalEmail(request.userIdHex)
      : false;
    if (!allowed) {
      const msg = "Promotional email blocked: customer has not opted in.";
      await finalizeLog("BLOCKED_UNSUBSCRIBED", null, msg);
      return {
        sent: false,
        configured,
        duplicateSkipped: false,
        status: "BLOCKED_UNSUBSCRIBED",
        providerMessageId: null,
        errorMessage: msg,
      };
    }
  }

  // 3. Do NOT pretend delivery succeeded when provider is not configured
  if (!emailEnv) {
    const msg =
      "Email provider not configured (set RESEND_API_KEY and EMAIL_FROM).";
    await finalizeLog("SKIPPED_UNCONFIGURED", null, msg);
    return {
      sent: false,
      configured: false,
      duplicateSkipped: false,
      status: "SKIPPED_UNCONFIGURED",
      providerMessageId: null,
      errorMessage: msg,
    };
  }

  // 4. Deliver via Resend REST API with 10s timeout & idempotency key header
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${emailEnv.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": request.dedupeKey.slice(0, 250),
      },
      body: JSON.stringify({
        from: emailEnv.from,
        to: [normalizedRecipient],
        ...(emailEnv.replyTo ? { reply_to: emailEnv.replyTo } : {}),
        subject: request.subject,
        html: request.html,
        text: request.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const rawText = await response.text();
    let parsedJson: { id?: string; message?: string; name?: string } | null =
      null;
    try {
      parsedJson = JSON.parse(rawText) as {
        id?: string;
        message?: string;
        name?: string;
      };
    } catch {
      parsedJson = null;
    }

    if (!response.ok) {
      const safeErr = sanitizeProviderError(
        parsedJson?.message || `Provider returned HTTP ${response.status}`,
      );
      console.error(
        `[Email] Delivery failed (${request.template}): ${safeErr}`,
      );
      await finalizeLog("FAILED", null, safeErr);
      void recordPlatformError({
        source: "email",
        severity: "error",
        operation: "SEND_RESEND_EMAIL",
        message: safeErr,
        retryable: true,
        retryKey: request.dedupeKey,
        retryPayload: {
          template: request.template,
          orderNumber: request.orderNumber ?? null,
        },
      });
      return {
        sent: false,
        configured: true,
        duplicateSkipped: false,
        status: "FAILED",
        providerMessageId: null,
        errorMessage: safeErr,
      };
    }

    const messageId = parsedJson?.id ?? null;
    await finalizeLog("SENT", messageId, null);
    return {
      sent: true,
      configured: true,
      duplicateSkipped: false,
      status: "SENT",
      providerMessageId: messageId,
      errorMessage: null,
    };
  } catch (error) {
    const rawMsg =
      error instanceof Error ? error.message : "Email provider network failure";
    const safeErr = sanitizeProviderError(rawMsg);
    console.error(`[Email] Delivery exception (${request.template}): ${safeErr}`);
    await finalizeLog("FAILED", null, safeErr);
    void recordPlatformError({
      source: "email",
      severity: "error",
      operation: "SEND_RESEND_EMAIL",
      message: safeErr,
      retryable: true,
      retryKey: request.dedupeKey,
      retryPayload: {
        template: request.template,
        orderNumber: request.orderNumber ?? null,
      },
    });
    return {
      sent: false,
      configured: true,
      duplicateSkipped: false,
      status: "FAILED",
      providerMessageId: null,
      errorMessage: safeErr,
    };
  }
}

export async function listAdminEmailLogs(limit = 30): Promise<{
  providerConfigured: boolean;
  logs: SerializedEmailLog[];
  summary: {
    sent: number;
    failed: number;
    skippedUnconfigured: number;
  };
}> {
  const providerConfigured = isEmailProviderConfigured();
  if (!isMongoConfigured()) {
    return {
      providerConfigured,
      logs: [],
      summary: { sent: 0, failed: 0, skippedUnconfigured: 0 },
    };
  }

  await ensureNotificationIndexes();
  const logsCol = await getCollection<EmailLogDocument>(COLLECTIONS.EMAIL_LOGS);
  const safeLimit = Math.min(100, Math.max(1, limit));

  const [docs, sent, failed, skippedUnconfigured] = await Promise.all([
    logsCol.find({}).sort({ createdAt: -1 }).limit(safeLimit).toArray(),
    logsCol.countDocuments({ status: "SENT" }),
    logsCol.countDocuments({ status: "FAILED" }),
    logsCol.countDocuments({ status: "SKIPPED_UNCONFIGURED" }),
  ]);

  return {
    providerConfigured,
    logs: docs.map(serializeEmailLog),
    summary: { sent, failed, skippedUnconfigured },
  };
}
