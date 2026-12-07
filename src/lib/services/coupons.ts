import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureAdminManagementIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  applyCouponSchema,
  couponInputSchema,
  updateCouponSchema,
} from "@/lib/validators/admin";
import {
  serializeCoupon,
  type CouponDocument,
  type SerializedCoupon,
} from "@/types/admin";

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid coupon data.",
      400,
      formatZodErrors(parsed.error),
    );
  }
  return parsed.data;
}

async function assertCouponsDbReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Coupon management requires MongoDB configuration.",
      503,
    );
  }
  await ensureAdminManagementIndexes();
}

export async function listAdminCoupons(): Promise<SerializedCoupon[]> {
  await assertCouponsDbReady();
  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
  return docs.map(serializeCoupon);
}

export async function createAdminCoupon(
  rawInput: unknown,
): Promise<SerializedCoupon> {
  const data = parsePayload(couponInputSchema, rawInput);
  await assertCouponsDbReady();

  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const existing = await col.findOne({ code: data.code });
  if (existing) {
    throw new ServiceError(
      "CONFLICT",
      `Coupon code "${data.code}" already exists.`,
      409,
    );
  }

  const now = new Date();
  const doc: CouponDocument = {
    _id: new ObjectId(),
    code: data.code,
    description: data.description,
    discountType: data.discountType,
    discountValue: data.discountValue,
    minOrderValue: data.minOrderValue,
    maxDiscountAmount: data.maxDiscountAmount ?? null,
    startDate: new Date(data.startDate),
    expiryDate: new Date(data.expiryDate),
    usageLimit: data.usageLimit ?? null,
    perCustomerLimit: data.perCustomerLimit,
    usedCount: 0,
    usagesByUser: [],
    isActive: data.isActive,
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(doc);
  return serializeCoupon(doc);
}

export async function updateAdminCoupon(
  rawId: string,
  rawInput: unknown,
): Promise<SerializedCoupon> {
  const idParsed = objectIdSchema.safeParse(rawId.trim());
  if (!idParsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid coupon ID.", 400);
  }
  const data = parsePayload(updateCouponSchema, rawInput);
  await assertCouponsDbReady();

  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const couponId = new ObjectId(idParsed.data);
  const existing = await col.findOne({ _id: couponId });
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Coupon not found.", 404);
  }

  const nextType = data.discountType ?? existing.discountType;
  const nextVal = data.discountValue ?? existing.discountValue;
  if (nextType === "PERCENTAGE" && (nextVal < 1 || nextVal > 90)) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Percentage discount must be between 1% and 90%.",
      400,
    );
  }

  const nextStart = data.startDate
    ? new Date(data.startDate)
    : existing.startDate;
  const nextExpiry = data.expiryDate
    ? new Date(data.expiryDate)
    : existing.expiryDate;
  if (nextExpiry.getTime() <= nextStart.getTime()) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Expiry date must be after start date.",
      400,
    );
  }

  const setFields: Partial<CouponDocument> = {
    updatedAt: new Date(),
    startDate: nextStart,
    expiryDate: nextExpiry,
  };
  if (data.description !== undefined) setFields.description = data.description;
  if (data.discountType !== undefined) setFields.discountType = data.discountType;
  if (data.discountValue !== undefined) setFields.discountValue = data.discountValue;
  if (data.minOrderValue !== undefined) setFields.minOrderValue = data.minOrderValue;
  if (data.maxDiscountAmount !== undefined) {
    setFields.maxDiscountAmount = data.maxDiscountAmount;
  }
  if (data.usageLimit !== undefined) setFields.usageLimit = data.usageLimit;
  if (data.perCustomerLimit !== undefined) {
    setFields.perCustomerLimit = data.perCustomerLimit;
  }
  if (data.isActive !== undefined) setFields.isActive = data.isActive;

  const updated = await col.findOneAndUpdate(
    { _id: couponId },
    { $set: setFields },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Coupon not found.", 404);
  }

  return serializeCoupon(updated);
}

/**
 * Deletes an unused or expired coupon. Active coupons that have already been
 * redeemed on orders cannot be hard-deleted (admin should deactivate instead).
 */
export async function deleteAdminCoupon(
  rawId: string,
): Promise<{ deletedId: string }> {
  const idParsed = objectIdSchema.safeParse(rawId.trim());
  if (!idParsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid coupon ID.", 400);
  }
  await assertCouponsDbReady();

  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const couponId = new ObjectId(idParsed.data);
  const existing = await col.findOne({ _id: couponId });

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Coupon not found.", 404);
  }

  const isExpired = existing.expiryDate.getTime() < Date.now();
  if (existing.usedCount > 0 && !isExpired) {
    throw new ServiceError(
      "CONFLICT",
      "This active coupon has already been used on customer orders. Deactivate it instead of deleting so audit history stays intact.",
      409,
    );
  }

  await col.deleteOne({ _id: couponId });
  return { deletedId: couponId.toHexString() };
}

export interface EvaluatedCouponResult {
  couponId: string;
  code: string;
  description: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  discountAmount: number;
}

/**
 * Server-side validation and discount calculation for a customer coupon code.
 */
export async function evaluateCouponForUser(params: {
  authenticatedUserId: string;
  rawCode: unknown;
  cartSubtotal: number;
}): Promise<EvaluatedCouponResult> {
  const { code } = parsePayload(applyCouponSchema, { code: params.rawCode });
  await assertCouponsDbReady();

  if (!ObjectId.isValid(params.authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }
  const userId = new ObjectId(params.authenticatedUserId);

  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const coupon = await col.findOne({ code });

  if (!coupon || !coupon.isActive) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Invalid or inactive coupon code.",
      400,
    );
  }

  const now = Date.now();
  if (now < coupon.startDate.getTime()) {
    throw new ServiceError(
      "BAD_REQUEST",
      "This coupon is not active yet.",
      400,
    );
  }

  if (now > coupon.expiryDate.getTime()) {
    throw new ServiceError("BAD_REQUEST", "This coupon has expired.", 400);
  }

  if (params.cartSubtotal < coupon.minOrderValue) {
    throw new ServiceError(
      "BAD_REQUEST",
      `A minimum bag subtotal of ₹${coupon.minOrderValue.toLocaleString("en-IN")} is required to use ${coupon.code}.`,
      400,
    );
  }

  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new ServiceError(
      "BAD_REQUEST",
      "This coupon has reached its maximum redemption limit.",
      400,
    );
  }

  const userRecord = coupon.usagesByUser.find((u) => u.userId.equals(userId));
  if (userRecord && userRecord.count >= coupon.perCustomerLimit) {
    throw new ServiceError(
      "BAD_REQUEST",
      "You have already redeemed this coupon the maximum number of times.",
      400,
    );
  }

  let computedDiscount =
    coupon.discountType === "PERCENTAGE"
      ? Math.round((params.cartSubtotal * coupon.discountValue) / 100)
      : Math.round(coupon.discountValue);

  if (coupon.maxDiscountAmount !== null) {
    computedDiscount = Math.min(computedDiscount, coupon.maxDiscountAmount);
  }

  computedDiscount = Math.max(
    0,
    Math.min(params.cartSubtotal, computedDiscount),
  );

  return {
    couponId: coupon._id.toHexString(),
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount: computedDiscount,
  };
}

/**
 * Atomically records coupon redemption when an order is created.
 */
export async function recordCouponRedemption(params: {
  couponIdHex: string;
  userId: ObjectId;
  session?: ClientSession;
}): Promise<boolean> {
  const col = await getCollection<CouponDocument>(COLLECTIONS.COUPONS);
  const couponId = new ObjectId(params.couponIdHex);
  const now = new Date();

  const existing = await col.findOne(
    { _id: couponId, isActive: true, expiryDate: { $gt: now } },
    params.session ? { session: params.session } : undefined,
  );
  if (!existing) return false;

  if (
    existing.usageLimit !== null &&
    existing.usedCount >= existing.usageLimit
  ) {
    return false;
  }

  const priorUser = existing.usagesByUser.find((u) =>
    u.userId.equals(params.userId),
  );
  if (priorUser && priorUser.count >= existing.perCustomerLimit) {
    return false;
  }

  const nextUsages = priorUser
    ? existing.usagesByUser.map((u) =>
        u.userId.equals(params.userId) ? { ...u, count: u.count + 1 } : u,
      )
    : [...existing.usagesByUser, { userId: params.userId, count: 1 }];

  const res = await col.updateOne(
    {
      _id: couponId,
      usedCount: existing.usedCount,
    },
    {
      $inc: { usedCount: 1 },
      $set: { usagesByUser: nextUsages, updatedAt: now },
    },
    params.session ? { session: params.session } : undefined,
  );

  return res.modifiedCount === 1;
}
