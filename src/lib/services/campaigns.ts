import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensurePhase11Indexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  campaignInputSchema,
  updateCampaignSchema,
} from "@/lib/validators/phase11";
import {
  serializeCampaign,
  type CampaignDocument,
  type CampaignPlacement,
  type SerializedCampaign,
} from "@/types/phase11";

export async function listAdminCampaigns(): Promise<SerializedCampaign[]> {
  if (!isMongoConfigured()) return [];
  await ensurePhase11Indexes();
  const col = await getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS);
  const docs = await col
    .find({})
    .sort({ priority: -1, createdAt: -1 })
    .toArray();
  return docs.map(serializeCampaign);
}

/**
 * Returns ONLY active, currently live promotional campaigns within [startDate, endDate].
 * Expired or upcoming scheduled campaigns are automatically excluded.
 */
export async function getActiveStorefrontCampaigns(
  placement?: CampaignPlacement,
): Promise<SerializedCampaign[]> {
  if (!isMongoConfigured()) return [];
  try {
    await ensurePhase11Indexes();
    const col = await getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS);
    const now = new Date();
    const filter: Record<string, unknown> = {
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    };
    if (placement) {
      filter.placement = placement;
    }
    const docs = await col
      .find(filter)
      .sort({ priority: -1, updatedAt: -1 })
      .limit(6)
      .toArray();
    return docs.map(serializeCampaign);
  } catch (error) {
    console.error("[Campaigns] Failed to fetch storefront campaigns:", error);
    return [];
  }
}

export async function createAdminCampaign(
  rawInput: unknown,
): Promise<SerializedCampaign> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Campaign persistence requires MongoDB configuration.",
      503,
    );
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = campaignInputSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid campaign fields.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS);
  const now = new Date();
  const data = parsed.data;

  const doc: CampaignDocument = {
    _id: new ObjectId(),
    title: data.title,
    badgeText: data.badgeText,
    subtitle: data.subtitle,
    discountHighlight: data.discountHighlight,
    linkedCouponCode: data.linkedCouponCode,
    ctaLabel: data.ctaLabel,
    ctaHref: data.ctaHref,
    placement: data.placement,
    priority: data.priority,
    startDate: new Date(data.startDate),
    endDate: new Date(data.endDate),
    isActive: data.isActive,
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(doc);
  return serializeCampaign(doc);
}

export async function updateAdminCampaign(
  rawId: string,
  rawInput: unknown,
): Promise<SerializedCampaign> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Campaign updates require MongoDB configuration.",
      503,
    );
  }

  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid campaign ID.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = updateCampaignSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid campaign update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS);
  const existing = await col.findOne({ _id: new ObjectId(idCheck.data) });
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Campaign not found.", 404);
  }

  const data = parsed.data;
  const nextStart = data.startDate
    ? new Date(data.startDate)
    : existing.startDate;
  const nextEnd = data.endDate ? new Date(data.endDate) : existing.endDate;
  if (nextEnd.getTime() <= nextStart.getTime()) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Campaign end date must be after start date.",
      400,
    );
  }

  const updateFields: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (data.title !== undefined) updateFields.title = data.title;
  if (data.badgeText !== undefined) updateFields.badgeText = data.badgeText;
  if (data.subtitle !== undefined) updateFields.subtitle = data.subtitle;
  if (data.discountHighlight !== undefined) {
    updateFields.discountHighlight = data.discountHighlight;
  }
  if (data.linkedCouponCode !== undefined) {
    updateFields.linkedCouponCode = data.linkedCouponCode;
  }
  if (data.ctaLabel !== undefined) updateFields.ctaLabel = data.ctaLabel;
  if (data.ctaHref !== undefined) updateFields.ctaHref = data.ctaHref;
  if (data.placement !== undefined) updateFields.placement = data.placement;
  if (data.priority !== undefined) updateFields.priority = data.priority;
  if (data.startDate !== undefined) updateFields.startDate = nextStart;
  if (data.endDate !== undefined) updateFields.endDate = nextEnd;
  if (data.isActive !== undefined) updateFields.isActive = data.isActive;

  const updated = await col.findOneAndUpdate(
    { _id: existing._id },
    { $set: updateFields },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Campaign not found.", 404);
  }
  return serializeCampaign(updated);
}

export async function deleteAdminCampaign(rawId: string): Promise<void> {
  if (!isMongoConfigured()) return;
  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid campaign ID.", 400);
  }

  await ensurePhase11Indexes();
  const col = await getCollection<CampaignDocument>(COLLECTIONS.CAMPAIGNS);
  const res = await col.deleteOne({ _id: new ObjectId(idCheck.data) });
  if (res.deletedCount === 0) {
    throw new ServiceError("NOT_FOUND", "Campaign not found.", 404);
  }
}
