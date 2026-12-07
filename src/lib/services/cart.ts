import "server-only";
import { ObjectId, type Filter } from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import { MOCK_PRODUCTS } from "@/data/products";
import { ensureCartAndWishlistIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { ServiceError } from "@/lib/services/errors";
import {
  buildStoreScopedFilter,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import type { StoreDocument } from "@/types/saas";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  addToCartSchema,
  cartItemIdParamSchema,
  MAX_CART_LINE_QUANTITY,
  MAX_CART_LINES,
  mergeCartSchema,
  updateCartItemQuantitySchema,
  validateGuestCartSchema,
} from "@/lib/validators/cart";
import type {
  CartDocument,
  CartItemDocument,
  CartNotice,
  CartSummary,
  HydratedCart,
} from "@/types/cart";
import type { ProductDocument } from "@/types/catalog";
import type {
  CartItem,
  Product,
  ProductColor,
  ProductVariant,
} from "@/types/storefront";

interface CatalogProductShape {
  idHex: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  images: Array<{ url: string; alt: string }>;
  thumbnail: string;
  sizes: string[];
  colors: ProductColor[];
  isActive: boolean;
  stock: number;
  variants?: ProductVariant[];
}

interface ResolvedVariant {
  valid: true;
  canonicalSize: string;
  canonicalColorName: string;
  canonicalColorHex: string;
  variantKey: string;
  variantId: string;
  availableStock: number;
  maxAllowedQuantity: number;
  image: string;
  price: number;
  originalPrice?: number;
}

interface InvalidVariant {
  valid: false;
  reason: string;
}

function toCatalogShapeFromMongo(doc: ProductDocument): CatalogProductShape {
  return {
    idHex: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
    price: doc.price,
    compareAtPrice: doc.compareAtPrice ?? null,
    images: doc.images.map((img) => ({ url: img.url, alt: img.alt })),
    thumbnail: doc.thumbnail,
    sizes: doc.sizes,
    colors: doc.colors,
    isActive: doc.isActive,
    stock: doc.stock,
    variants: doc.variants,
  };
}

function toCatalogShapeFromPreview(prod: Product): CatalogProductShape {
  return {
    idHex: prod.id,
    name: prod.name,
    slug: prod.slug,
    price: prod.price,
    compareAtPrice: prod.originalPrice ?? null,
    images: prod.images,
    thumbnail: prod.images[0]?.url ?? "",
    sizes: prod.sizes,
    colors: prod.colors,
    isActive: true,
    stock: prod.stock,
    variants: prod.variants,
  };
}

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid cart request data.";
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

async function assertCartDbReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Shopping bag persistence requires MongoDB configuration. Please set MONGODB_URI in your environment.",
      503,
    );
  }
  await ensureCartAndWishlistIndexes();
}

function buildCanonicalVariantKey(
  productId: string,
  size: string,
  color: string,
): string {
  return `${productId}__${size.trim().toLowerCase()}__${color.trim().toLowerCase()}`;
}

function resolveVariant(
  product: CatalogProductShape,
  selectedSize: string,
  selectedColor: string,
): ResolvedVariant | InvalidVariant {
  if (!product.isActive) {
    return {
      valid: false,
      reason: `${product.name} is no longer available.`,
    };
  }

  let canonicalSize = selectedSize.trim();
  if (product.sizes.length > 0) {
    const matchedSize = product.sizes.find(
      (s) => s.trim().toLowerCase() === canonicalSize.toLowerCase(),
    );
    if (!matchedSize) {
      return {
        valid: false,
        reason: `Size "${selectedSize}" is not available for ${product.name}.`,
      };
    }
    canonicalSize = matchedSize;
  }

  let canonicalColor: ProductColor = {
    name: selectedColor.trim(),
    hex: "#302A30",
  };
  if (product.colors.length > 0) {
    const matchedColor = product.colors.find(
      (c) => c.name.trim().toLowerCase() === selectedColor.trim().toLowerCase(),
    );
    if (!matchedColor) {
      return {
        valid: false,
        reason: `Colour "${selectedColor}" is not available for ${product.name}.`,
      };
    }
    canonicalColor = matchedColor;
  }

  let availableStock = product.stock;
  let variantSku: string | null = null;

  if (product.variants && product.variants.length > 0) {
    const matchedVariant = product.variants.find(
      (v) =>
        v.size.trim().toLowerCase() === canonicalSize.toLowerCase() &&
        v.color.trim().toLowerCase() === canonicalColor.name.toLowerCase(),
    );
    if (!matchedVariant) {
      return {
        valid: false,
        reason: `${product.name} in ${canonicalSize} / ${canonicalColor.name} is unavailable.`,
      };
    }
    availableStock = matchedVariant.stock;
    variantSku = matchedVariant.sku;
  }

  if (availableStock <= 0) {
    return {
      valid: false,
      reason: `${product.name} (${canonicalSize}, ${canonicalColor.name}) is currently out of stock.`,
    };
  }

  const variantKey = buildCanonicalVariantKey(
    product.idHex,
    canonicalSize,
    canonicalColor.name,
  );

  const image =
    canonicalColor.image ??
    product.images[0]?.url ??
    product.thumbnail ??
    "/images/products/supima-tee-ivory.jpg";

  const originalPrice =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? product.compareAtPrice
      : undefined;

  return {
    valid: true,
    canonicalSize,
    canonicalColorName: canonicalColor.name,
    canonicalColorHex: canonicalColor.hex,
    variantKey,
    variantId: variantSku ?? variantKey,
    availableStock,
    maxAllowedQuantity: Math.min(availableStock, MAX_CART_LINE_QUANTITY),
    image,
    price: product.price,
    originalPrice,
  };
}

/**
 * Computes authoritative cart totals on the server using configured business rules.
 */
export function buildCartSummary(
  items: CartItem[],
  shippingConfig?: {
    shippingCharge: number;
    freeShippingThreshold: number;
  },
): CartSummary {
  const freeShippingThreshold =
    shippingConfig?.freeShippingThreshold ??
    SITE_CONFIG.shipping.freeShippingThresholdInr;
  const standardShippingFee =
    shippingConfig?.shippingCharge ?? SITE_CONFIG.shipping.standardShippingFeeInr;

  let itemCount = 0;
  let mrpTotal = 0;
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity);
    const unitPrice = item.price;
    const unitMrp =
      item.originalPrice && item.originalPrice > unitPrice
        ? item.originalPrice
        : unitPrice;

    itemCount += qty;
    subtotal += unitPrice * qty;
    mrpTotal += unitMrp * qty;
  }

  const discountTotal = Math.max(0, mrpTotal - subtotal);
  const shippingFee =
    subtotal === 0
      ? 0
      : subtotal >= freeShippingThreshold
        ? 0
        : standardShippingFee;
  const amountToFreeShipping =
    subtotal === 0
      ? freeShippingThreshold
      : Math.max(0, freeShippingThreshold - subtotal);

  return {
    itemCount,
    mrpTotal,
    discountTotal,
    subtotal,
    shippingFee,
    freeShippingThreshold,
    amountToFreeShipping,
    total: subtotal + shippingFee,
    currency: "INR",
  };
}

export function buildEmptyHydratedCart(): HydratedCart {
  return {
    items: [],
    summary: buildCartSummary([]),
    notices: [],
    updatedAt: null,
  };
}

async function findMongoProductByIdentifier(
  productId: string,
  productSlug?: string,
  store?: StoreDocument,
): Promise<ProductDocument | null> {
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const storeFilter = store
    ? buildStoreScopedFilter<ProductDocument>(store._id, store.isPrimary)
    : {};

  if (ObjectId.isValid(productId)) {
    const byId = await productsCol.findOne({
      $and: [storeFilter, { _id: new ObjectId(productId) }],
    } as Filter<ProductDocument>);
    if (byId) return byId;
  }

  const candidateSlug = productSlug?.trim().toLowerCase();
  if (candidateSlug) {
    const bySlug = await productsCol.findOne({
      $and: [storeFilter, { slug: candidateSlug }],
    } as Filter<ProductDocument>);
    if (bySlug) return bySlug;
  }

  return null;
}

function buildCartOwnerFilter(
  userId: ObjectId,
  store: StoreDocument,
): Filter<CartDocument> {
  if (store.isPrimary) {
    return {
      userId,
      $or: [
        { storeId: store._id },
        { storeId: { $exists: false } },
        { storeId: null },
      ],
    };
  }
  return { userId, storeId: store._id };
}

/**
 * Loads and revalidates the authenticated customer's MongoDB cart against live
 * product prices, active status, and stock availability (scoped per store).
 */
export async function getCustomerCart(
  authenticatedUserId: string,
  extraNotices: CartNotice[] = [],
  storeSlugOrId?: string | null,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  await assertCartDbReady();

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const [cartDoc, settings] = await Promise.all([
    cartsCol.findOne(buildCartOwnerFilter(userId, store)),
    getStoreSettings(store.slug),
  ]);

  if (!cartDoc || cartDoc.items.length === 0) {
    return {
      items: [],
      summary: buildCartSummary([], settings),
      notices: extraNotices,
      updatedAt: cartDoc ? cartDoc.updatedAt.toISOString() : null,
    };
  }

  const uniqueProductIds = Array.from(
    new Map(
      cartDoc.items.map((item) => [item.productId.toHexString(), item.productId]),
    ).values(),
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const productDocs =
    uniqueProductIds.length > 0
      ? await productsCol
          .find({ _id: { $in: uniqueProductIds } })
          .toArray()
      : [];

  const productById = new Map<string, CatalogProductShape>();
  for (const doc of productDocs) {
    productById.set(doc._id.toHexString(), toCatalogShapeFromMongo(doc));
  }

  const notices: CartNotice[] = [...extraNotices];
  const hydratedItems: CartItem[] = [];
  const cleanedDbItems: CartItemDocument[] = [];
  let needsDbSync = false;

  for (const storedItem of cartDoc.items) {
    const product = productById.get(storedItem.productId.toHexString());
    if (!product) {
      notices.push({
        type: "item_unavailable",
        message: `${storedItem.productName} (${storedItem.selectedSize}) is no longer available and was removed from your bag.`,
        productSlug: storedItem.productSlug,
      });
      needsDbSync = true;
      continue;
    }

    const resolved = resolveVariant(
      product,
      storedItem.selectedSize,
      storedItem.selectedColor,
    );

    if (!resolved.valid) {
      notices.push({
        type: "item_unavailable",
        message: `${product.name} (${storedItem.selectedSize}, ${storedItem.selectedColor}) is currently unavailable and was removed from your bag.`,
        productSlug: product.slug,
      });
      needsDbSync = true;
      continue;
    }

    let validQty = storedItem.quantity;
    if (validQty > resolved.maxAllowedQuantity) {
      validQty = resolved.maxAllowedQuantity;
      notices.push({
        type: "quantity_adjusted",
        message: `Quantity for ${product.name} (${resolved.canonicalSize}) was adjusted to ${validQty} based on available stock.`,
        productSlug: product.slug,
      });
      needsDbSync = true;
    }

    if (
      typeof storedItem.priceAtAdd === "number" &&
      storedItem.priceAtAdd !== resolved.price
    ) {
      notices.push({
        type: "price_changed",
        message: `The price of ${product.name} updated from ₹${storedItem.priceAtAdd.toLocaleString("en-IN")} to ₹${resolved.price.toLocaleString("en-IN")}.`,
        productSlug: product.slug,
      });
      needsDbSync = true;
    }

    const itemId =
      storedItem.itemId || new ObjectId().toHexString();
    if (!storedItem.itemId) needsDbSync = true;

    cleanedDbItems.push({
      ...storedItem,
      itemId,
      variantId: resolved.variantId,
      productName: product.name,
      productSlug: product.slug,
      productImage: resolved.image,
      selectedColor: resolved.canonicalColorName,
      selectedColorHex: resolved.canonicalColorHex,
      selectedSize: resolved.canonicalSize,
      quantity: validQty,
      priceAtAdd: resolved.price,
    });

    hydratedItems.push({
      key: itemId,
      itemId,
      variantId: resolved.variantId,
      productId: product.idHex,
      slug: product.slug,
      name: product.name,
      price: resolved.price,
      originalPrice: resolved.originalPrice,
      lineSubtotal: resolved.price * validQty,
      image: resolved.image,
      size: resolved.canonicalSize,
      color: resolved.canonicalColorName,
      colorHex: resolved.canonicalColorHex,
      quantity: validQty,
      maxStock: resolved.availableStock,
      addedAt: storedItem.addedAt.toISOString(),
    });
  }

  let updatedAt = cartDoc.updatedAt;
  if (needsDbSync) {
    updatedAt = new Date();
    await cartsCol.updateOne(
      { _id: cartDoc._id },
      { $set: { items: cleanedDbItems, updatedAt } },
    );
  }

  return {
    items: hydratedItems,
    summary: buildCartSummary(hydratedItems, settings),
    notices,
    updatedAt: updatedAt.toISOString(),
  };
}

/**
 * Adds a product variant to the authenticated customer's MongoDB cart (or
 * increments quantity if the identical variant already exists), enforcing live stock.
 */
export async function addCustomerCartItem(
  authenticatedUserId: string,
  rawInput: unknown,
  storeSlugOrId?: string | null,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  const data = parsePayload(addToCartSchema, rawInput);
  await assertCartDbReady();

  const store = await resolvePublicStoreScope(data.store ?? storeSlugOrId);
  if (store.status === "SUSPENDED") {
    throw new ServiceError(
      "FORBIDDEN",
      "This store is currently suspended and cannot accept cart items.",
      403,
    );
  }

  const productDoc = await findMongoProductByIdentifier(
    data.productId,
    data.productSlug,
    store,
  );
  if (!productDoc || !productDoc.isActive) {
    throw new ServiceError(
      "NOT_FOUND",
      "This product is no longer available.",
      404,
    );
  }

  const productShape = toCatalogShapeFromMongo(productDoc);
  const resolved = resolveVariant(
    productShape,
    data.selectedSize,
    data.selectedColor,
  );
  if (!resolved.valid) {
    throw new ServiceError("BAD_REQUEST", resolved.reason, 400);
  }

  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const existingCart = await cartsCol.findOne({ userId });
  const items = existingCart ? [...existingCart.items] : [];

  const existingIndex = items.findIndex(
    (line) =>
      buildCanonicalVariantKey(
        line.productId.toHexString(),
        line.selectedSize,
        line.selectedColor,
      ) === resolved.variantKey,
  );

  const currentQty = existingIndex >= 0 ? (items[existingIndex]?.quantity ?? 0) : 0;
  const requestedTotalQty = currentQty + data.quantity;

  if (requestedTotalQty > resolved.availableStock) {
    const message =
      currentQty > 0
        ? `Only ${resolved.availableStock} units available in stock (you already have ${currentQty} in your bag).`
        : `Only ${resolved.availableStock} units available in stock.`;
    throw new ServiceError("BAD_REQUEST", message, 400);
  }

  if (requestedTotalQty > MAX_CART_LINE_QUANTITY) {
    throw new ServiceError(
      "BAD_REQUEST",
      `Maximum ${MAX_CART_LINE_QUANTITY} units per variant allowed in bag.`,
      400,
    );
  }

  const now = new Date();

  if (existingIndex >= 0 && items[existingIndex]) {
    items[existingIndex] = {
      ...items[existingIndex],
      variantId: resolved.variantId,
      productName: productDoc.name,
      productSlug: productDoc.slug,
      productImage: resolved.image,
      selectedColor: resolved.canonicalColorName,
      selectedColorHex: resolved.canonicalColorHex,
      selectedSize: resolved.canonicalSize,
      quantity: requestedTotalQty,
      priceAtAdd: resolved.price,
    };
  } else {
    if (items.length >= MAX_CART_LINES) {
      throw new ServiceError(
        "BAD_REQUEST",
        `Your bag can hold at most ${MAX_CART_LINES} distinct items.`,
        400,
      );
    }

    items.push({
      itemId: new ObjectId().toHexString(),
      productId: productDoc._id,
      variantId: resolved.variantId,
      productName: productDoc.name,
      productSlug: productDoc.slug,
      productImage: resolved.image,
      selectedColor: resolved.canonicalColorName,
      selectedColorHex: resolved.canonicalColorHex,
      selectedSize: resolved.canonicalSize,
      quantity: requestedTotalQty,
      priceAtAdd: resolved.price,
      addedAt: now,
    });
  }

  await cartsCol.updateOne(
    buildCartOwnerFilter(userId, store),
    {
      $set: { items, storeId: store._id, updatedAt: now },
      $setOnInsert: { userId, createdAt: now },
    },
    { upsert: true },
  );

  return getCustomerCart(authenticatedUserId, [], store.slug);
}

/**
 * Updates the quantity of a specific cart line (`itemId` or `variantId`) for
 * the authenticated customer, validating live stock limits.
 */
export async function updateCustomerCartItemQuantity(
  authenticatedUserId: string,
  rawItemId: string,
  rawInput: unknown,
  storeSlugOrId?: string | null,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  const itemId = parsePayload(cartItemIdParamSchema, rawItemId);
  const data = parsePayload(updateCartItemQuantitySchema, rawInput);
  await assertCartDbReady();

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const cartDoc = await cartsCol.findOne(buildCartOwnerFilter(userId, store));

  if (!cartDoc) {
    throw new ServiceError("NOT_FOUND", "Shopping bag not found.", 404);
  }

  const targetIndex = cartDoc.items.findIndex(
    (item) => item.itemId === itemId || item.variantId === itemId,
  );

  if (targetIndex < 0 || !cartDoc.items[targetIndex]) {
    throw new ServiceError("NOT_FOUND", "Item not found in your bag.", 404);
  }

  const targetItem = cartDoc.items[targetIndex];
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const productDoc = await productsCol.findOne({ _id: targetItem.productId });

  if (!productDoc || !productDoc.isActive) {
    const remaining = cartDoc.items.filter((_, idx) => idx !== targetIndex);
    await cartsCol.updateOne(
      { _id: cartDoc._id },
      { $set: { items: remaining, updatedAt: new Date() } },
    );
    throw new ServiceError(
      "BAD_REQUEST",
      "This item is no longer available and was removed from your bag.",
      400,
    );
  }

  const resolved = resolveVariant(
    toCatalogShapeFromMongo(productDoc),
    targetItem.selectedSize,
    targetItem.selectedColor,
  );

  if (!resolved.valid) {
    const remaining = cartDoc.items.filter((_, idx) => idx !== targetIndex);
    await cartsCol.updateOne(
      { _id: cartDoc._id },
      { $set: { items: remaining, updatedAt: new Date() } },
    );
    throw new ServiceError("BAD_REQUEST", resolved.reason, 400);
  }

  if (data.quantity > resolved.availableStock) {
    throw new ServiceError(
      "BAD_REQUEST",
      `Only ${resolved.availableStock} units available in stock.`,
      400,
    );
  }

  const nextItems = [...cartDoc.items];
  nextItems[targetIndex] = {
    ...targetItem,
    quantity: data.quantity,
    priceAtAdd: resolved.price,
    productImage: resolved.image,
    productName: productDoc.name,
    productSlug: productDoc.slug,
  };

  await cartsCol.updateOne(
    { _id: cartDoc._id },
    { $set: { items: nextItems, updatedAt: new Date() } },
  );

  return getCustomerCart(authenticatedUserId, [], store.slug);
}

/**
 * Removes a single variant item from the authenticated customer's MongoDB cart.
 */
export async function removeCustomerCartItem(
  authenticatedUserId: string,
  rawItemId: string,
  storeSlugOrId?: string | null,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  const itemId = parsePayload(cartItemIdParamSchema, rawItemId);
  await assertCartDbReady();

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const cartDoc = await cartsCol.findOne(buildCartOwnerFilter(userId, store));

  if (!cartDoc) {
    return buildEmptyHydratedCart();
  }

  const filtered = cartDoc.items.filter(
    (item) => item.itemId !== itemId && item.variantId !== itemId,
  );

  await cartsCol.updateOne(
    { _id: cartDoc._id },
    { $set: { items: filtered, updatedAt: new Date() } },
  );

  return getCustomerCart(authenticatedUserId, [], store.slug);
}

/**
 * Clears all items from the authenticated customer's MongoDB cart.
 */
export async function clearCustomerCart(
  authenticatedUserId: string,
  storeSlugOrId?: string | null,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  await assertCartDbReady();

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  await cartsCol.updateOne(
    buildCartOwnerFilter(userId, store),
    { $set: { items: [], updatedAt: new Date() } },
  );

  return buildEmptyHydratedCart();
}

/**
 * Merges a guest localStorage cart into the authenticated customer's MongoDB cart:
 * - Combines quantities for identical product + size + colour variants without duplicates.
 * - Keeps distinct sizes or colours as separate entries.
 * - Validates live product availability and clamps to current stock limits.
 */
export async function mergeGuestCartWithCustomerCart(
  authenticatedUserId: string,
  rawInput: unknown,
): Promise<HydratedCart> {
  const userId = parseUserObjectId(authenticatedUserId);
  const data = parsePayload(mergeCartSchema, rawInput);
  await assertCartDbReady();

  if (data.items.length === 0) {
    return getCustomerCart(authenticatedUserId);
  }

  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );

  const existingCart = await cartsCol.findOne({ userId });
  const existingItems = existingCart?.items ?? [];

  // Gather all ObjectIds and slugs referenced by existing + guest items
  const objectIdMap = new Map<string, ObjectId>();
  const slugSet = new Set<string>();

  for (const item of existingItems) {
    objectIdMap.set(item.productId.toHexString(), item.productId);
    if (item.productSlug) slugSet.add(item.productSlug.toLowerCase());
  }

  for (const guestItem of data.items) {
    if (ObjectId.isValid(guestItem.productId)) {
      const oid = new ObjectId(guestItem.productId);
      objectIdMap.set(oid.toHexString(), oid);
    }
    if (guestItem.productSlug) {
      slugSet.add(guestItem.productSlug.toLowerCase());
    }
  }

  const orConditions: Array<Record<string, unknown>> = [];
  if (objectIdMap.size > 0) {
    orConditions.push({ _id: { $in: Array.from(objectIdMap.values()) } });
  }
  if (slugSet.size > 0) {
    orConditions.push({ slug: { $in: Array.from(slugSet) } });
  }

  const productDocs =
    orConditions.length > 0
      ? await productsCol.find({ $or: orConditions }).toArray()
      : [];

  const productById = new Map<string, ProductDocument>();
  const productBySlug = new Map<string, ProductDocument>();
  for (const doc of productDocs) {
    productById.set(doc._id.toHexString(), doc);
    productBySlug.set(doc.slug.toLowerCase(), doc);
  }

  const mergedByVariantKey = new Map<string, CartItemDocument>();
  const mergeNotices: CartNotice[] = [];
  const now = new Date();

  // 1. Seed existing customer cart items
  for (const existing of existingItems) {
    const productDoc =
      productById.get(existing.productId.toHexString()) ??
      productBySlug.get(existing.productSlug.toLowerCase());

    if (!productDoc || !productDoc.isActive) {
      mergeNotices.push({
        type: "item_unavailable",
        message: `${existing.productName} is no longer available and was removed.`,
        productSlug: existing.productSlug,
      });
      continue;
    }

    const resolved = resolveVariant(
      toCatalogShapeFromMongo(productDoc),
      existing.selectedSize,
      existing.selectedColor,
    );
    if (!resolved.valid) {
      mergeNotices.push({
        type: "item_unavailable",
        message: resolved.reason,
        productSlug: productDoc.slug,
      });
      continue;
    }

    const clampedQty = Math.min(existing.quantity, resolved.maxAllowedQuantity);
    if (clampedQty < existing.quantity) {
      mergeNotices.push({
        type: "quantity_adjusted",
        message: `Quantity for ${productDoc.name} (${resolved.canonicalSize}) was capped at ${clampedQty} due to stock limits.`,
        productSlug: productDoc.slug,
      });
    }

    mergedByVariantKey.set(resolved.variantKey, {
      itemId: existing.itemId || new ObjectId().toHexString(),
      productId: productDoc._id,
      variantId: resolved.variantId,
      productName: productDoc.name,
      productSlug: productDoc.slug,
      productImage: resolved.image,
      selectedColor: resolved.canonicalColorName,
      selectedColorHex: resolved.canonicalColorHex,
      selectedSize: resolved.canonicalSize,
      quantity: clampedQty,
      priceAtAdd: resolved.price,
      addedAt: existing.addedAt ?? now,
    });
  }

  // 2. Merge guest cart items (combine quantities for identical variants)
  for (const guest of data.items) {
    const productDoc =
      (ObjectId.isValid(guest.productId)
        ? productById.get(new ObjectId(guest.productId).toHexString())
        : undefined) ??
      (guest.productSlug
        ? productBySlug.get(guest.productSlug.toLowerCase())
        : undefined);

    if (!productDoc || !productDoc.isActive) {
      mergeNotices.push({
        type: "item_unavailable",
        message: "An unavailable item from your guest bag could not be added.",
        productSlug: guest.productSlug,
      });
      continue;
    }

    const resolved = resolveVariant(
      toCatalogShapeFromMongo(productDoc),
      guest.selectedSize,
      guest.selectedColor,
    );
    if (!resolved.valid) {
      mergeNotices.push({
        type: "item_unavailable",
        message: resolved.reason,
        productSlug: productDoc.slug,
      });
      continue;
    }

    const existingMerged = mergedByVariantKey.get(resolved.variantKey);
    if (existingMerged) {
      const combined = existingMerged.quantity + guest.quantity;
      const clamped = Math.min(combined, resolved.maxAllowedQuantity);
      if (clamped < combined) {
        mergeNotices.push({
          type: "quantity_adjusted",
          message: `Combined quantity for ${productDoc.name} (${resolved.canonicalSize}) was set to ${clamped} based on available stock.`,
          productSlug: productDoc.slug,
        });
      }
      mergedByVariantKey.set(resolved.variantKey, {
        ...existingMerged,
        quantity: clamped,
        priceAtAdd: resolved.price,
      });
    } else if (mergedByVariantKey.size < MAX_CART_LINES) {
      const clamped = Math.min(guest.quantity, resolved.maxAllowedQuantity);
      if (clamped < guest.quantity) {
        mergeNotices.push({
          type: "quantity_adjusted",
          message: `Quantity for ${productDoc.name} (${resolved.canonicalSize}) was set to ${clamped} based on available stock.`,
          productSlug: productDoc.slug,
        });
      }
      mergedByVariantKey.set(resolved.variantKey, {
        itemId: new ObjectId().toHexString(),
        productId: productDoc._id,
        variantId: resolved.variantId,
        productName: productDoc.name,
        productSlug: productDoc.slug,
        productImage: resolved.image,
        selectedColor: resolved.canonicalColorName,
        selectedColorHex: resolved.canonicalColorHex,
        selectedSize: resolved.canonicalSize,
        quantity: clamped,
        priceAtAdd: resolved.price,
        addedAt: now,
      });
    }
  }

  const mergedItems = Array.from(mergedByVariantKey.values());

  await cartsCol.updateOne(
    { userId },
    {
      $set: { items: mergedItems, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  return getCustomerCart(authenticatedUserId, mergeNotices);
}

/**
 * Validates a guest cart against live MongoDB catalog products (or preview
 * catalog when MongoDB is not configured locally), returning authoritative
 * server-calculated prices, stock limits, notices, and totals.
 */
export async function validateGuestCartItems(
  rawInput: unknown,
): Promise<HydratedCart> {
  const data = parsePayload(validateGuestCartSchema, rawInput);

  if (data.items.length === 0) {
    return buildEmptyHydratedCart();
  }

  const productById = new Map<string, CatalogProductShape>();
  const productBySlug = new Map<string, CatalogProductShape>();

  if (isMongoConfigured()) {
    const productsCol = await getCollection<ProductDocument>(
      COLLECTIONS.PRODUCTS,
    );
    const objectIds = data.items
      .filter((i) => ObjectId.isValid(i.productId))
      .map((i) => new ObjectId(i.productId));
    const slugs = data.items
      .map((i) => i.productSlug?.toLowerCase())
      .filter((s): s is string => Boolean(s));

    const orConditions: Array<Record<string, unknown>> = [];
    if (objectIds.length > 0) orConditions.push({ _id: { $in: objectIds } });
    if (slugs.length > 0) orConditions.push({ slug: { $in: slugs } });

    const docs =
      orConditions.length > 0
        ? await productsCol.find({ $or: orConditions }).toArray()
        : [];

    for (const doc of docs) {
      const shape = toCatalogShapeFromMongo(doc);
      productById.set(shape.idHex, shape);
      productBySlug.set(shape.slug.toLowerCase(), shape);
    }
  } else {
    for (const prod of MOCK_PRODUCTS) {
      const shape = toCatalogShapeFromPreview(prod);
      productById.set(shape.idHex, shape);
      productBySlug.set(shape.slug.toLowerCase(), shape);
    }
  }

  const dedupedByVariant = new Map<string, CartItem>();
  const notices: CartNotice[] = [];

  for (const rawItem of data.items) {
    const product =
      productById.get(rawItem.productId) ??
      (rawItem.productSlug
        ? productBySlug.get(rawItem.productSlug.toLowerCase())
        : undefined);

    if (!product || !product.isActive) {
      notices.push({
        type: "item_unavailable",
        message: "An unavailable item was removed from your shopping bag.",
        productSlug: rawItem.productSlug,
      });
      continue;
    }

    const resolved = resolveVariant(
      product,
      rawItem.selectedSize,
      rawItem.selectedColor,
    );

    if (!resolved.valid) {
      notices.push({
        type: "item_unavailable",
        message: resolved.reason,
        productSlug: product.slug,
      });
      continue;
    }

    if (
      typeof rawItem.priceAtAdd === "number" &&
      rawItem.priceAtAdd > 0 &&
      rawItem.priceAtAdd !== resolved.price
    ) {
      notices.push({
        type: "price_changed",
        message: `The price of ${product.name} updated to ₹${resolved.price.toLocaleString("en-IN")}.`,
        productSlug: product.slug,
      });
    }

    const existing = dedupedByVariant.get(resolved.variantKey);
    const combinedQty = (existing?.quantity ?? 0) + rawItem.quantity;
    const clampedQty = Math.min(combinedQty, resolved.maxAllowedQuantity);

    if (clampedQty < combinedQty) {
      notices.push({
        type: "quantity_adjusted",
        message: `Quantity for ${product.name} (${resolved.canonicalSize}) was adjusted to ${clampedQty} based on available stock.`,
        productSlug: product.slug,
      });
    }

    const clientKey = `${product.idHex}__${resolved.canonicalSize}__${resolved.canonicalColorName}`;

    dedupedByVariant.set(resolved.variantKey, {
      key: clientKey,
      variantId: resolved.variantId,
      productId: product.idHex,
      slug: product.slug,
      name: product.name,
      price: resolved.price,
      originalPrice: resolved.originalPrice,
      lineSubtotal: resolved.price * clampedQty,
      image: resolved.image,
      size: resolved.canonicalSize,
      color: resolved.canonicalColorName,
      colorHex: resolved.canonicalColorHex,
      quantity: clampedQty,
      maxStock: resolved.availableStock,
    });
  }

  const validatedItems = Array.from(dedupedByVariant.values());
  const settings = await getStoreSettings();

  return {
    items: validatedItems,
    summary: buildCartSummary(validatedItems, settings),
    notices,
    updatedAt: new Date().toISOString(),
  };
}
