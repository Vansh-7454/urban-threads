import "server-only";
import { MongoServerError, ObjectId, type Filter } from "mongodb";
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
  adminModerateReviewSchema,
  adminReviewsQuerySchema,
  submitCustomerReviewSchema,
} from "@/lib/validators/admin";
import { escapeRegex } from "@/lib/validators/catalog";
import {
  serializeAdminReview,
  serializePublicReview,
  type ReviewDocument,
  type SerializedAdminReview,
  type SerializedPublicReview,
} from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import type { ProductDocument } from "@/types/catalog";
import type { OrderDocument } from "@/types/order";

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid review payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }
  return parsed.data;
}

async function recalculateProductRatingFromApprovedReviews(
  productId: ObjectId,
): Promise<void> {
  const [reviewsCol, productsCol] = await Promise.all([
    getCollection<ReviewDocument>(COLLECTIONS.REVIEWS),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
  ]);

  const stats = await reviewsCol
    .aggregate<{ avgRating: number; count: number }>([
      { $match: { productId, status: "APPROVED" } },
      {
        $group: {
          _id: "$productId",
          avgRating: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const summary = stats[0];
  if (summary && summary.count > 0) {
    await productsCol.updateOne(
      { _id: productId },
      {
        $set: {
          rating: Math.round(summary.avgRating * 10) / 10,
          reviewCount: summary.count,
          updatedAt: new Date(),
        },
      },
    );
  }
}

/**
 * Public read-only query returning ONLY `APPROVED` reviews for a product.
 */
export async function listPublicApprovedReviews(
  productIdOrSlug: string,
): Promise<SerializedPublicReview[]> {
  if (!isMongoConfigured()) return [];

  const trimmed = productIdOrSlug.trim();
  if (!trimmed) return [];

  try {
    const reviewsCol = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
    const filter: Filter<ReviewDocument> = ObjectId.isValid(trimmed)
      ? { productId: new ObjectId(trimmed), status: "APPROVED" }
      : { productSlug: trimmed.toLowerCase(), status: "APPROVED" };

    const docs = await reviewsCol
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .toArray();

    return docs.map(serializePublicReview);
  } catch (error) {
    console.error("[Reviews] Failed to load public reviews:", error);
    return [];
  }
}

/**
 * Returns top recent approved customer reviews across products for storefront
 * homepage highlights without exposing customer email addresses.
 */
export async function listRecentFeaturedApprovedReviews(
  limit = 3,
): Promise<
  Array<{
    id: string;
    customerName: string;
    productName: string;
    productSlug: string;
    rating: number;
    title: string;
    comment: string;
    isVerifiedPurchase: boolean;
  }>
> {
  if (!isMongoConfigured()) return [];

  try {
    const reviewsCol = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
    const docs = await reviewsCol
      .find({ status: "APPROVED", rating: { $gte: 4 } })
      .sort({ createdAt: -1 })
      .limit(Math.max(1, Math.min(10, limit)))
      .toArray();

    return docs.map((doc) => ({
      id: doc._id.toHexString(),
      customerName: doc.customerName,
      productName: doc.productName,
      productSlug: doc.productSlug,
      rating: doc.rating,
      title: doc.title,
      comment: doc.comment,
      isVerifiedPurchase: doc.isVerifiedPurchase,
    }));
  } catch {
    return [];
  }
}

/**
 * Allows an authenticated customer to submit a review (`status: "PENDING"`
 * awaiting admin approval before appearing publicly).
 */
export async function submitCustomerReview(
  user: PublicUser,
  rawInput: unknown,
): Promise<{ message: string }> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Customer reviews require MongoDB configuration.",
      503,
    );
  }

  const data = parsePayload(submitCustomerReviewSchema, rawInput);
  await ensureAdminManagementIndexes();

  if (!ObjectId.isValid(user.id)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }
  const userId = new ObjectId(user.id);

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const productDoc = ObjectId.isValid(data.productId)
    ? await productsCol.findOne({
        _id: new ObjectId(data.productId),
        isActive: true,
      })
    : data.productSlug
      ? await productsCol.findOne({
          slug: data.productSlug.toLowerCase(),
          isActive: true,
        })
      : null;

  if (!productDoc) {
    throw new ServiceError("NOT_FOUND", "Product not found.", 404);
  }

  const reviewsCol = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
  const existing = await reviewsCol.findOne({
    productId: productDoc._id,
    userId,
  });

  if (existing) {
    throw new ServiceError(
      "CONFLICT",
      "You have already submitted a review for this piece.",
      409,
    );
  }

  // Check verified purchase in `orders`
  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const purchasedOrder = await ordersCol.findOne({
    userId,
    orderStatus: { $ne: "CANCELLED" },
    "items.productId": productDoc._id,
  });

  const now = new Date();
  const doc: ReviewDocument = {
    _id: new ObjectId(),
    productId: productDoc._id,
    productName: productDoc.name,
    productSlug: productDoc.slug,
    productImage: productDoc.images[0]?.url ?? productDoc.thumbnail,
    userId,
    customerName: user.fullName,
    customerEmail: user.email,
    rating: data.rating,
    title: data.title,
    comment: data.comment,
    isVerifiedPurchase: Boolean(purchasedOrder),
    status: "PENDING",
    moderatedBy: null,
    moderatedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await reviewsCol.insertOne(doc);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ServiceError(
        "CONFLICT",
        "You have already submitted a review for this piece.",
        409,
      );
    }
    throw error;
  }

  return {
    message:
      "Thank you for your review. It has been submitted for moderation and will appear once approved.",
  };
}

export async function listAdminReviews(rawQuery: unknown = {}): Promise<{
  reviews: SerializedAdminReview[];
  counts: {
    all: number;
    pending: number;
    approved: number;
    rejected: number;
    hidden: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  if (!isMongoConfigured()) {
    return {
      reviews: [],
      counts: { all: 0, pending: 0, approved: 0, rejected: 0, hidden: 0 },
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  const query = parsePayload(adminReviewsQuerySchema, rawQuery);
  await ensureAdminManagementIndexes();

  const col = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
  const filter: Filter<ReviewDocument> = {};

  if (query.status !== "ALL") {
    filter.status = query.status;
  }

  if (query.search && query.search.length > 0) {
    const safeRegex = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [
      { productName: safeRegex },
      { customerName: safeRegex },
      { customerEmail: safeRegex },
      { title: safeRegex },
      { comment: safeRegex },
    ];
  }

  const [total, docs, all, pending, approved, rejected, hidden] =
    await Promise.all([
      col.countDocuments(filter),
      col
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .toArray(),
      col.countDocuments({}),
      col.countDocuments({ status: "PENDING" }),
      col.countDocuments({ status: "APPROVED" }),
      col.countDocuments({ status: "REJECTED" }),
      col.countDocuments({ status: "HIDDEN" }),
    ]);

  return {
    reviews: docs.map(serializeAdminReview),
    counts: { all, pending, approved, rejected, hidden },
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function moderateAdminReview(
  adminUser: PublicUser,
  rawInput: unknown,
): Promise<SerializedAdminReview> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const data = parsePayload(adminModerateReviewSchema, rawInput);
  await ensureAdminManagementIndexes();

  const col = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
  const now = new Date();

  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(data.reviewId) },
    {
      $set: {
        status: data.status,
        moderatedBy: adminUser.id,
        moderatedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Review not found.", 404);
  }

  await recalculateProductRatingFromApprovedReviews(updated.productId);
  return serializeAdminReview(updated);
}

export async function deleteAdminReview(
  rawReviewId: string,
): Promise<{ deletedId: string }> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const parsed = objectIdSchema.safeParse(rawReviewId.trim());
  if (!parsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid review ID.", 400);
  }

  const col = await getCollection<ReviewDocument>(COLLECTIONS.REVIEWS);
  const deleted = await col.findOneAndDelete({ _id: new ObjectId(parsed.data) });
  if (!deleted) {
    throw new ServiceError("NOT_FOUND", "Review not found.", 404);
  }

  await recalculateProductRatingFromApprovedReviews(deleted.productId);
  return { deletedId: parsed.data };
}
