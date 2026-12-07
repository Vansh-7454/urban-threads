import "server-only";
import { ObjectId } from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { MOCK_PRODUCTS } from "@/data/products";
import { ensureCartAndWishlistIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  MAX_WISHLIST_ITEMS,
  mergeWishlistSchema,
  wishlistProductInputSchema,
} from "@/lib/validators/cart";
import type { HydratedWishlist, WishlistDocument } from "@/types/cart";
import {
  serializeProduct,
  toStorefrontProduct,
  type ProductDocument,
} from "@/types/catalog";
import type { Product } from "@/types/storefront";

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid wishlist request data.";
    throw new ServiceError("VALIDATION_ERROR", firstIssue, 400, formatted);
  }
  return parsed.data;
}

function parseUserObjectId(authenticatedUserId: string): ObjectId {
  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }
  return new ObjectId(authenticatedUserId);
}

async function assertWishlistDbReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Wishlist persistence requires MongoDB configuration. Please set MONGODB_URI in your environment.",
      503,
    );
  }
  await ensureCartAndWishlistIndexes();
}

async function resolveActiveMongoProduct(
  productId: string,
  productSlug?: string,
): Promise<ProductDocument | null> {
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );

  if (ObjectId.isValid(productId)) {
    const byId = await productsCol.findOne({
      _id: new ObjectId(productId),
      isActive: true,
    });
    if (byId) return byId;
  }

  const candidateSlug = productSlug?.trim().toLowerCase();
  if (candidateSlug) {
    const bySlug = await productsCol.findOne({
      slug: candidateSlug,
      isActive: true,
    });
    if (bySlug) return bySlug;
  }

  return null;
}

/**
 * Loads the authenticated customer's MongoDB wishlist and hydrates live product
 * details (prices, available colours, sizes, and stock).
 */
export async function getCustomerWishlist(
  authenticatedUserId: string,
): Promise<HydratedWishlist> {
  const userId = parseUserObjectId(authenticatedUserId);
  await assertWishlistDbReady();

  const wishlistsCol = await getCollection<WishlistDocument>(
    COLLECTIONS.WISHLISTS,
  );
  const doc = await wishlistsCol.findOne({ userId });

  if (!doc || doc.productIds.length === 0) {
    return {
      productIds: [],
      products: [],
      updatedAt: doc ? doc.updatedAt.toISOString() : null,
    };
  }

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const activeDocs = await productsCol
    .find({ _id: { $in: doc.productIds }, isActive: true })
    .toArray();

  const productById = new Map<string, Product>();
  for (const pDoc of activeDocs) {
    productById.set(
      pDoc._id.toHexString(),
      toStorefrontProduct(serializeProduct(pDoc)),
    );
  }

  // Preserve saved ordering (most recently saved last -> display newest first or saved order)
  const orderedProducts: Product[] = [];
  const validObjectIds: ObjectId[] = [];

  for (const oid of doc.productIds) {
    const prod = productById.get(oid.toHexString());
    if (prod) {
      orderedProducts.push(prod);
      validObjectIds.push(oid);
    }
  }

  // Prune any deactivated/deleted product references cleanly
  if (validObjectIds.length !== doc.productIds.length) {
    await wishlistsCol.updateOne(
      { _id: doc._id },
      { $set: { productIds: validObjectIds, updatedAt: new Date() } },
    );
  }

  return {
    productIds: validObjectIds.map((id) => id.toHexString()),
    products: orderedProducts,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Adds a validated active product to the authenticated customer's wishlist
 * using `$addToSet` so duplicate entries never occur.
 */
export async function addProductToCustomerWishlist(
  authenticatedUserId: string,
  rawInput: unknown,
): Promise<HydratedWishlist> {
  const userId = parseUserObjectId(authenticatedUserId);
  const data = parsePayload(wishlistProductInputSchema, rawInput);
  await assertWishlistDbReady();

  const productDoc = await resolveActiveMongoProduct(
    data.productId,
    data.productSlug,
  );
  if (!productDoc) {
    throw new ServiceError(
      "NOT_FOUND",
      "Product not found or currently unavailable.",
      404,
    );
  }

  const wishlistsCol = await getCollection<WishlistDocument>(
    COLLECTIONS.WISHLISTS,
  );
  const existing = await wishlistsCol.findOne(
    { userId },
    { projection: { productIds: 1 } },
  );

  if (
    existing &&
    existing.productIds.length >= MAX_WISHLIST_ITEMS &&
    !existing.productIds.some((id) => id.equals(productDoc._id))
  ) {
    throw new ServiceError(
      "BAD_REQUEST",
      `Your wishlist can hold up to ${MAX_WISHLIST_ITEMS} saved items.`,
      400,
    );
  }

  const now = new Date();
  await wishlistsCol.updateOne(
    { userId },
    {
      $addToSet: { productIds: productDoc._id },
      $set: { updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  return getCustomerWishlist(authenticatedUserId);
}

/**
 * Removes a product from the authenticated customer's MongoDB wishlist.
 */
export async function removeProductFromCustomerWishlist(
  authenticatedUserId: string,
  rawProductId: string,
): Promise<HydratedWishlist> {
  const userId = parseUserObjectId(authenticatedUserId);
  const identifier = rawProductId.trim();
  if (!identifier) {
    throw new ServiceError("BAD_REQUEST", "Product identifier is required.", 400);
  }
  await assertWishlistDbReady();

  let targetObjectId: ObjectId | null = ObjectId.isValid(identifier)
    ? new ObjectId(identifier)
    : null;

  if (!targetObjectId) {
    const productsCol = await getCollection<ProductDocument>(
      COLLECTIONS.PRODUCTS,
    );
    const bySlug = await productsCol.findOne(
      { slug: identifier.toLowerCase() },
      { projection: { _id: 1 } },
    );
    targetObjectId = bySlug?._id ?? null;
  }

  if (targetObjectId) {
    const wishlistsCol = await getCollection<WishlistDocument>(
      COLLECTIONS.WISHLISTS,
    );
    await wishlistsCol.updateOne(
      { userId },
      {
        $pull: { productIds: targetObjectId },
        $set: { updatedAt: new Date() },
      },
    );
  }

  return getCustomerWishlist(authenticatedUserId);
}

/**
 * Merges locally saved guest wishlist products into the authenticated customer's
 * MongoDB wishlist without duplicates (`$addToSet` with `$each`).
 */
export async function mergeGuestWishlistWithCustomerWishlist(
  authenticatedUserId: string,
  rawInput: unknown,
): Promise<HydratedWishlist> {
  const userId = parseUserObjectId(authenticatedUserId);
  const data = parsePayload(mergeWishlistSchema, rawInput);
  await assertWishlistDbReady();

  if (data.items.length === 0) {
    return getCustomerWishlist(authenticatedUserId);
  }

  const objectIds = data.items
    .filter((i) => ObjectId.isValid(i.productId))
    .map((i) => new ObjectId(i.productId));
  const slugs = data.items
    .map((i) => i.productSlug?.toLowerCase())
    .filter((s): s is string => Boolean(s));

  const orConditions: Array<Record<string, unknown>> = [];
  if (objectIds.length > 0) orConditions.push({ _id: { $in: objectIds } });
  if (slugs.length > 0) orConditions.push({ slug: { $in: slugs } });

  if (orConditions.length > 0) {
    const productsCol = await getCollection<ProductDocument>(
      COLLECTIONS.PRODUCTS,
    );
    const validProducts = await productsCol
      .find({ isActive: true, $or: orConditions }, { projection: { _id: 1 } })
      .limit(MAX_WISHLIST_ITEMS)
      .toArray();

    if (validProducts.length > 0) {
      const wishlistsCol = await getCollection<WishlistDocument>(
        COLLECTIONS.WISHLISTS,
      );
      const now = new Date();
      await wishlistsCol.updateOne(
        { userId },
        {
          $addToSet: {
            productIds: { $each: validProducts.map((p) => p._id) },
          },
          $set: { updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );
    }
  }

  return getCustomerWishlist(authenticatedUserId);
}

/**
 * Resolves public active product details for a guest user's localStorage wishlist
 * (supports both MongoDB ObjectIds/slugs and local preview IDs when unconfigured).
 */
export async function resolvePublicWishlistProducts(
  rawIdentifiers: string[],
): Promise<HydratedWishlist> {
  const identifiers = Array.from(
    new Set(
      rawIdentifiers
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= 140),
    ),
  ).slice(0, MAX_WISHLIST_ITEMS);

  if (identifiers.length === 0) {
    return {
      productIds: [],
      products: [],
      updatedAt: null,
    };
  }

  if (!isMongoConfigured()) {
    const matched: Product[] = [];
    for (const idOrSlug of identifiers) {
      const prod = MOCK_PRODUCTS.find(
        (p) => p.id === idOrSlug || p.slug === idOrSlug.toLowerCase(),
      );
      if (prod && !matched.some((m) => m.id === prod.id)) {
        matched.push(prod);
      }
    }
    return {
      productIds: matched.map((p) => p.id),
      products: matched,
      updatedAt: new Date().toISOString(),
    };
  }

  const objectIds = identifiers
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));
  const slugs = identifiers.map((id) => id.toLowerCase());

  const orConditions: Array<Record<string, unknown>> = [
    { slug: { $in: slugs } },
  ];
  if (objectIds.length > 0) {
    orConditions.unshift({ _id: { $in: objectIds } });
  }

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const docs = await productsCol
    .find({ isActive: true, $or: orConditions })
    .toArray();

  const byId = new Map<string, Product>();
  const bySlug = new Map<string, Product>();
  for (const doc of docs) {
    const prod = toStorefrontProduct(serializeProduct(doc));
    byId.set(prod.id, prod);
    bySlug.set(prod.slug.toLowerCase(), prod);
  }

  const resolved: Product[] = [];
  for (const idOrSlug of identifiers) {
    const found =
      byId.get(idOrSlug) ?? bySlug.get(idOrSlug.toLowerCase());
    if (found && !resolved.some((p) => p.id === found.id)) {
      resolved.push(found);
    }
  }

  return {
    productIds: resolved.map((p) => p.id),
    products: resolved,
    updatedAt: new Date().toISOString(),
  };
}
