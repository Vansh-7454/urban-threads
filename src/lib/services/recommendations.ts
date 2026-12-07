import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import {
  serializeProduct,
  toStorefrontProduct,
  type ProductDocument,
} from "@/types/catalog";
import type { WishlistDocument } from "@/types/cart";
import type { OrderDocument } from "@/types/order";
import type { Product } from "@/types/storefront";

export async function getStorefrontProductsBySlugs(
  slugs: string[],
): Promise<Product[]> {
  if (!isMongoConfigured() || slugs.length === 0) return [];
  const cleanSlugs = Array.from(
    new Set(
      slugs
        .map((s) => s.trim().toLowerCase())
        .filter((s) => /^[a-z0-9-]+$/.test(s)),
    ),
  ).slice(0, 12);

  if (cleanSlugs.length === 0) return [];

  const col = await getCollection<ProductDocument>(COLLECTIONS.PRODUCTS);
  const docs = await col
    .find({ slug: { $in: cleanSlugs }, isActive: true })
    .toArray();

  const bySlug = new Map<string, Product>();
  for (const doc of docs) {
    bySlug.set(doc.slug, toStorefrontProduct(serializeProduct(doc)));
  }

  return cleanSlugs
    .map((slug) => bySlug.get(slug))
    .filter((p): p is Product => Boolean(p));
}

export async function getPersonalizedRecommendations(params: {
  userIdHex?: string | null;
  currentSlug?: string | null;
  recentSlugs?: string[];
  limit?: number;
}): Promise<Product[]> {
  if (!isMongoConfigured()) return [];

  const limit = Math.min(12, Math.max(1, params.limit ?? 4));
  const productsCol = await getCollection<ProductDocument>(COLLECTIONS.PRODUCTS);

  const activeProducts = await productsCol
    .find({ isActive: true, stock: { $gt: 0 } })
    .limit(120)
    .toArray();

  if (activeProducts.length === 0) return [];

  const categoryWeights = new Map<string, number>();
  const tagWeights = new Map<string, number>();
  const excludeSlugs = new Set<string>();
  const excludeIds = new Set<string>();

  if (params.currentSlug) {
    excludeSlugs.add(params.currentSlug.toLowerCase());
  }

  const productBySlug = new Map<string, ProductDocument>();
  const productById = new Map<string, ProductDocument>();
  for (const p of activeProducts) {
    productBySlug.set(p.slug, p);
    productById.set(p._id.toHexString(), p);
  }

  const boostFromProduct = (p: ProductDocument | undefined, weight: number) => {
    if (!p) return;
    categoryWeights.set(
      p.categorySlug,
      (categoryWeights.get(p.categorySlug) ?? 0) + weight,
    );
    for (const tag of p.tags) {
      tagWeights.set(tag, (tagWeights.get(tag) ?? 0) + weight * 0.5);
    }
  };

  if (params.currentSlug) {
    boostFromProduct(
      productBySlug.get(params.currentSlug.toLowerCase()),
      4,
    );
  }

  for (const rSlug of (params.recentSlugs ?? []).slice(0, 8)) {
    const clean = rSlug.trim().toLowerCase();
    if (clean === params.currentSlug?.toLowerCase()) continue;
    boostFromProduct(productBySlug.get(clean), 2.5);
  }

  if (params.userIdHex && ObjectId.isValid(params.userIdHex)) {
    const userId = new ObjectId(params.userIdHex);
    const [ordersCol, wishlistsCol] = await Promise.all([
      getCollection<OrderDocument>(COLLECTIONS.ORDERS),
      getCollection<WishlistDocument>(COLLECTIONS.WISHLISTS),
    ]);

    const [recentOrders, wishlistDoc] = await Promise.all([
      ordersCol
        .find(
          { userId, orderStatus: { $ne: "CANCELLED" } },
          { projection: { items: 1 } },
        )
        .sort({ createdAt: -1 })
        .limit(8)
        .toArray(),
      wishlistsCol.findOne({ userId }),
    ]);

    for (const order of recentOrders) {
      for (const item of order.items) {
        const pid = item.productId.toHexString();
        excludeIds.add(pid);
        boostFromProduct(productById.get(pid), 3);
      }
    }

    for (const wid of wishlistDoc?.productIds ?? []) {
      const pid = wid.toHexString();
      boostFromProduct(productById.get(pid), 2);
    }
  }

  const scored = activeProducts
    .filter(
      (p) =>
        !excludeSlugs.has(p.slug) && !excludeIds.has(p._id.toHexString()),
    )
    .map((p) => {
      let score =
        (p.isFeatured ? 1.5 : 0) +
        (p.isNewArrival ? 1.2 : 0) +
        (p.rating ?? 4.5) * 0.6;
      score += categoryWeights.get(p.categorySlug) ?? 0;
      for (const tag of p.tags) {
        score += tagWeights.get(tag) ?? 0;
      }
      return { p, score };
    })
    .sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, limit).map((entry) => entry.p);

  // If exclusion of previously ordered items left fewer than `limit`, backfill from highest rated active products
  if (selected.length < limit) {
    const selectedIds = new Set(selected.map((p) => p._id.toHexString()));
    for (const p of activeProducts) {
      if (
        !excludeSlugs.has(p.slug) &&
        !selectedIds.has(p._id.toHexString())
      ) {
        selected.push(p);
        selectedIds.add(p._id.toHexString());
        if (selected.length >= limit) break;
      }
    }
  }

  return selected.map((doc) => toStorefrontProduct(serializeProduct(doc)));
}
