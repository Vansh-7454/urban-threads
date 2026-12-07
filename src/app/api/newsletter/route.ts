import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import { handleApiError, NO_STORE_HEADERS, parseJsonBody } from "@/lib/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import { emailSchema, formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const subscribeSchema = z
  .object({
    email: emailSchema,
    source: z.string().trim().max(60).optional().default("homepage"),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(
      `newsletter-subscribe:${getClientIp(request)}`,
      20,
      10 * 60 * 1000,
    );

    const raw = sanitizeNoSqlPayload(await parseJsonBody(request));
    const parsed = subscribeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
        400,
        formatZodErrors(parsed.error),
      );
    }

    if (!isMongoConfigured()) {
      throw new ServiceError(
        "INTERNAL_ERROR",
        "Newsletter persistence requires MongoDB configuration.",
        503,
      );
    }

    const col = await getCollection<{
      _id: ObjectId;
      email: string;
      source: string;
      subscribedAt: Date;
      updatedAt: Date;
    }>(COLLECTIONS.NEWSLETTER_SUBSCRIBERS);

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const now = new Date();
    const existing = await col.findOne({ email: normalizedEmail });

    await col.updateOne(
      { email: normalizedEmail },
      {
        $set: {
          email: normalizedEmail,
          source: parsed.data.source,
          updatedAt: now,
        },
        $setOnInsert: {
          _id: new ObjectId(),
          subscribedAt: now,
        },
      },
      { upsert: true },
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          email: normalizedEmail,
          alreadySubscribed: Boolean(existing),
        },
      },
      { status: existing ? 200 : 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/newsletter" });
  }
}
