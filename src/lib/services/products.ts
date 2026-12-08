import "server-only";
import { ObjectId, type Filter, type Sort } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { getCollection } from "@/lib/mongodb";
import {
  serializeProduct,
  type CategoryDocument,
  type ProductDocument,
  type SerializedProduct,
} from "@/types/catalog";
import {
  createProductSchema,
  escapeRegex,
  parseObjectId,
  productQuerySchema,
  slugParamSchema,
  updateProductSchema,
  type CreateProductInput,
  type ProductApiSort,
  type ProductQueryInput,
  type UpdateProductInput,
} from "@/lib/validators/catalog";
import { formatZodErrors } from "@/lib/validation";
import { adminProductsQuerySchema } from "@/lib/validators/admin";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import {
  buildStoreScopedFilter,
  enforceStorePlanLimit,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import type { PublicUser } from "@/types/auth";
import type { OrderDocument } from "@/types/order";

function pushAndCondition(
  filter: Filter<ProductDocument>,
  condition: Filter<ProductDocument>,
): void {
  if (!condition || Object.keys(condition).length === 0) return;
  if (filter.$and) {
    filter.$and.push(condition);
  } else {
    filter.$and = [condition];
  }
}

const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  "mens-clothing": "men",
  "womens-clothing": "women",
};

function mapSortOption(sort: ProductApiSort): Sort {
  switch (sort) {
    case "price-low":
    case "price-asc":
      return { price: 1, createdAt: -1 };
    case "price-high":
    case "price-desc":
      return { price: -1, createdAt: -1 };
    case "newest":
      return { isNewArrival: -1, createdAt: -1 };
    case "popular":
    case "rating":
      return { reviewCount: -1, rating: -1, createdAt: -1 };
    case "featured":
    default:
      return { isFeatured: -1, createdAt: -1 };
  }
}

export interface ProductListResult {
  products: SerializedProduct[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  total: number;
}

/**
 * Queries active products with pagination, search, category/price/size/color
 * filters, featured/newArrival flags, and sorting.
 */
export async function queryActiveProducts(
  rawQuery: Partial<Record<keyof ProductQueryInput, unknown>>,
): Promise<ProductListResult> {
  const parsed = productQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid product query parameters",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const query = parsed.data;
  const store = await resolvePublicStoreScope(query.store);
  const storeFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );
  const catStoreFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );

  const [productsCol, categoriesCol] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
  ]);

  const filter: Filter<ProductDocument> = {
    isActive: true,
  };
  pushAndCondition(filter, storeFilter);

  if (query.ids) {
    const objectIds = query.ids
      .split(",")
      .map((s) => parseObjectId(s.trim()))
      .filter((id): id is ObjectId => id !== null);

    if (objectIds.length === 0) {
      return {
        products: [],
        pagination: {
          page: query.page,
          limit: query.limit,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
        total: 0,
      };
    }
    filter._id = { $in: objectIds };
  }

  if (query.search && query.search.trim().length > 0) {
    const rawSearch = query.search.trim();
    const tokens = rawSearch
      .split(/[\s-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
      .slice(0, 6);

    // Also find matching categories so searching "shirts", "jeans", "t-shirt", etc. matches products in those categories
    const fullFlexiblePattern = escapeRegex(rawSearch).replace(/\\-|\\s+/g, "[\\s-]?");
    const fullRegex = new RegExp(fullFlexiblePattern, "i");
    const matchingCategories = await categoriesCol
      .find(
        {
          $and: [
            catStoreFilter,
            { isActive: true },
            {
              $or: [
                { name: fullRegex },
                { slug: fullRegex },
              ],
            },
          ],
        } as Filter<CategoryDocument>,
        { projection: { _id: 1 } },
      )
      .toArray();
    const matchingCategoryIds = matchingCategories.map((c) => c._id);

    if (tokens.length <= 1) {
      const regex = fullRegex;
      const orClauses: Filter<ProductDocument>[] = [
        { name: regex },
        { slug: regex },
        { shortDescription: regex },
        { description: regex },
        { material: regex },
        { tags: regex },
        { "colors.name": regex },
        { gender: regex },
      ];
      if (matchingCategoryIds.length > 0) {
        orClauses.push({ categoryId: { $in: matchingCategoryIds } });
      }
      pushAndCondition(filter, { $or: orClauses });
    } else {
      // Multi-word query: either match the flexible full phrase (e.g., "t shirt" -> "t-shirt")
      // OR every token matches at least one product field
      const tokenAndClauses: Filter<ProductDocument>[] = tokens.map((token) => {
        const tokenRegex = new RegExp(escapeRegex(token), "i");
        return {
          $or: [
            { name: tokenRegex },
            { shortDescription: tokenRegex },
            { description: tokenRegex },
            { material: tokenRegex },
            { tags: tokenRegex },
            { "colors.name": tokenRegex },
            { gender: tokenRegex },
          ],
        };
      });

      const phraseOr: Filter<ProductDocument>[] = [
        { name: fullRegex },
        { slug: fullRegex },
        { shortDescription: fullRegex },
        { tags: fullRegex },
        { $and: tokenAndClauses },
      ];
      if (matchingCategoryIds.length > 0) {
        phraseOr.push({ categoryId: { $in: matchingCategoryIds } });
      }
      pushAndCondition(filter, { $or: phraseOr });
    }
  }

  if (query.category) {
    const canonicalSlug =
      CATEGORY_SLUG_ALIASES[query.category] ?? query.category;
    const categoryDoc = await categoriesCol.findOne({
      $and: [catStoreFilter, { slug: canonicalSlug, isActive: true }],
    } as Filter<CategoryDocument>);

    if (!categoryDoc) {
      return {
        products: [],
        pagination: {
          page: query.page,
          limit: query.limit,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
        total: 0,
      };
    }

    const childDocs = await categoriesCol
      .find(
        { $and: [catStoreFilter, { parentId: categoryDoc._id, isActive: true }] } as Filter<CategoryDocument>,
        { projection: { _id: 1, slug: 1 } },
      )
      .toArray();
    const categoryIds = [categoryDoc._id, ...childDocs.map((c) => c._id)];
    const categorySlugs = [categoryDoc.slug, ...childDocs.map((c) => c.slug)];

    const categoryMatch: Filter<ProductDocument> =
      canonicalSlug === "men"
        ? { tags: "men", $nor: [{ tags: "women" }] }
        : canonicalSlug === "women"
          ? { tags: "women", $nor: [{ tags: "men" }] }
          : {
              $or: [
                { categoryId: { $in: categoryIds } },
                { categorySlug: { $in: categorySlugs } },
                { tags: { $in: categorySlugs } },
              ],
            };

    if (filter.$and) {
      filter.$and.push(categoryMatch);
    } else if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, categoryMatch];
      delete filter.$or;
    } else {
      Object.assign(filter, categoryMatch);
    }
  }

  if (query.gender) {
    const opposite = query.gender === "men" ? "women" : "men";
    const genderMatch: Filter<ProductDocument> = {
      tags: query.gender,
      $nor: [{ tags: opposite }],
    };
    if (filter.$and) {
      filter.$and.push(genderMatch);
    } else {
      filter.$and = [genderMatch];
    }
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {};
    if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
    filter.price = priceFilter;
  }

  if (query.size) {
    const sizes = query.size
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (sizes.length > 0) {
      filter.sizes = { $in: sizes };
    }
  }

  if (query.color) {
    const colorPatterns = query.color
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => new RegExp(`^${escapeRegex(c)}$`, "i"));
    if (colorPatterns.length > 0) {
      filter["colors.name"] = { $in: colorPatterns };
    }
  }

  if (query.featured !== undefined) {
    filter.isFeatured = query.featured;
  }

  if (query.newArrival !== undefined) {
    filter.isNewArrival = query.newArrival;
  }

  const skip = (query.page - 1) * query.limit;
  const sort = mapSortOption(query.sort);

  const [rawDocs, total] = await Promise.all([
    productsCol.find(filter).sort(sort).skip(skip).limit(query.limit).toArray(),
    productsCol.countDocuments(filter),
  ]);

  let docs = rawDocs;
  if (query.search && query.search.trim().length > 0 && (!query.sort || query.sort === "featured")) {
    const needle = query.search.trim().toLowerCase();
    docs = [...rawDocs].sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      const aScore = aName.startsWith(needle) ? 3 : aName.includes(needle) ? 2 : 1;
      const bScore = bName.startsWith(needle) ? 3 : bName.includes(needle) ? 2 : 1;
      return bScore - aScore;
    });
  }

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    products: docs.map((doc) => serializeProduct(doc)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
    total,
  };
}

/**
 * Fetches a single active product by slug. Returns null if not found or inactive.
 */
export async function getActiveProductBySlug(
  slug: string,
  storeSlugOrId?: string | null,
): Promise<SerializedProduct | null> {
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Invalid product slug",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const storeFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const doc = await productsCol.findOne({
    $and: [storeFilter, { slug: parsed.data, isActive: true }],
  } as Filter<ProductDocument>);

  return doc ? serializeProduct(doc) : null;
}

/**
 * Returns related active products prioritizing same category or overlapping tags.
 */
export async function getRelatedActiveProducts(
  product: SerializedProduct,
  limit = 4,
  storeSlugOrId?: string | null,
): Promise<SerializedProduct[]> {
  const store = await resolvePublicStoreScope(storeSlugOrId);
  const storeFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const excludeId = parseObjectId(product.id);
  const baseExclude = excludeId ? { _id: { $ne: excludeId } } : {};

  const isMenOnly =
    product.tags.includes("men") && !product.tags.includes("women");
  const isWomenOnly =
    product.tags.includes("women") && !product.tags.includes("men");

  const departmentGuard: Filter<ProductDocument> = isMenOnly
    ? { tags: "men" }
    : isWomenOnly
      ? { tags: "women" }
      : {};

  const primary = await productsCol
    .find({
      $and: [
        storeFilter,
        {
          isActive: true,
          ...baseExclude,
          ...departmentGuard,
          categorySlug: product.categorySlug,
        },
      ],
    } as Filter<ProductDocument>)
    .sort({ isFeatured: -1, rating: -1 })
    .limit(limit)
    .toArray();

  if (primary.length >= limit) {
    return primary.map((doc) => serializeProduct(doc));
  }

  const foundIds = primary.map((d) => d._id);
  if (excludeId) foundIds.push(excludeId);

  const fallback = await productsCol
    .find({
      $and: [
        storeFilter,
        {
          isActive: true,
          ...departmentGuard,
          _id: { $nin: foundIds },
        },
      ],
    } as Filter<ProductDocument>)
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(limit - primary.length)
    .toArray();

  return [...primary, ...fallback].map((doc) => serializeProduct(doc));
}

/* ============================================================================
 * Admin Management Preparation (Server-only; NOT exposed via public API routes)
 * ============================================================================ */

export async function createProduct(
  rawInput: CreateProductInput,
  adminUser?: PublicUser,
): Promise<SerializedProduct> {
  const parsed = createProductSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid product payload",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  await enforceStorePlanLimit(store, "products");

  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );
  const catStoreFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );

  const data = parsed.data;
  const categoryObjectId = parseObjectId(data.categoryId);
  if (!categoryObjectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid categoryId", 400);
  }

  const [productsCol, categoriesCol] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
  ]);

  const category = await categoriesCol.findOne({
    $and: [catStoreFilter, { _id: categoryObjectId }],
  } as Filter<CategoryDocument>);
  if (!category) {
    throw new ServiceError("NOT_FOUND", "Referenced category not found", 404);
  }

  const duplicate = await productsCol.findOne({
    $and: [
      prodStoreFilter,
      { $or: [{ slug: data.slug }, { sku: data.sku }] },
    ],
  } as Filter<ProductDocument>);
  if (duplicate) {
    throw new ServiceError(
      "CONFLICT",
      duplicate.slug === data.slug
        ? "A product with this slug already exists"
        : "A product with this SKU already exists",
      409,
    );
  }

  const now = new Date();
  const doc: ProductDocument = {
    _id: new ObjectId(),
    storeId: store._id,
    name: data.name,
    slug: data.slug,
    description: data.description,
    shortDescription: data.shortDescription,
    sku: data.sku,
    categoryId: category._id,
    categorySlug: category.slug,
    price: data.price,
    compareAtPrice: data.compareAtPrice ?? null,
    images: data.images,
    thumbnail: data.thumbnail ?? data.images[0]?.url ?? "",
    sizes: data.sizes,
    colors: data.colors,
    material: data.material,
    brand: data.brand,
    tags: data.tags,
    fit: data.fit,
    care: data.care,
    details: data.details,
    rating: data.rating,
    reviewCount: data.reviewCount,
    isFeatured: data.isFeatured,
    isNewArrival: data.isNewArrival,
    isActive: data.isActive,
    stock: data.stock,
    variants: data.variants,
    createdAt: now,
    updatedAt: now,
  };

  await productsCol.insertOne(doc);
  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "PRODUCT_CREATED",
      resourceType: "product",
      resourceId: doc._id.toHexString(),
      summary: `Created product "${doc.name}" (${doc.sku})`,
      metadata: { slug: doc.slug, sku: doc.sku, price: doc.price, stock: doc.stock },
    });
  }
  return serializeProduct(doc);
}

export async function updateProduct(
  id: string,
  rawInput: UpdateProductInput,
  adminUser?: PublicUser,
): Promise<SerializedProduct> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid product ID", 400);
  }

  const parsed = updateProductSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid product update payload",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );
  const catStoreFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );

  const data = parsed.data;
  const [productsCol, categoriesCol] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
  ]);

  const updateFields: Partial<ProductDocument> = {
    updatedAt: new Date(),
  };

  if (data.categoryId !== undefined) {
    const categoryObjectId = parseObjectId(data.categoryId);
    if (!categoryObjectId) {
      throw new ServiceError("BAD_REQUEST", "Invalid categoryId", 400);
    }
    const category = await categoriesCol.findOne({
      $and: [catStoreFilter, { _id: categoryObjectId }],
    } as Filter<CategoryDocument>);
    if (!category) {
      throw new ServiceError("NOT_FOUND", "Referenced category not found", 404);
    }
    updateFields.categoryId = category._id;
    updateFields.categorySlug = category.slug;
  }

  if (data.slug !== undefined) {
    const duplicate = await productsCol.findOne({
      $and: [prodStoreFilter, { slug: data.slug, _id: { $ne: objectId } }],
    } as Filter<ProductDocument>);
    if (duplicate) {
      throw new ServiceError(
        "CONFLICT",
        "Another product already uses this slug",
        409,
      );
    }
    updateFields.slug = data.slug;
  }

  if (data.sku !== undefined) {
    const duplicate = await productsCol.findOne({
      $and: [prodStoreFilter, { sku: data.sku, _id: { $ne: objectId } }],
    } as Filter<ProductDocument>);
    if (duplicate) {
      throw new ServiceError(
        "CONFLICT",
        "Another product already uses this SKU",
        409,
      );
    }
    updateFields.sku = data.sku;
  }

  if (data.name !== undefined) updateFields.name = data.name;
  if (data.description !== undefined) updateFields.description = data.description;
  if (data.shortDescription !== undefined) {
    updateFields.shortDescription = data.shortDescription;
  }
  if (data.price !== undefined) updateFields.price = data.price;
  if (data.compareAtPrice !== undefined) {
    updateFields.compareAtPrice = data.compareAtPrice;
  }
  if (data.images !== undefined) {
    updateFields.images = data.images;
    if (data.thumbnail === undefined && data.images[0]?.url) {
      updateFields.thumbnail = data.images[0].url;
    }
  }
  if (data.thumbnail !== undefined) updateFields.thumbnail = data.thumbnail;
  if (data.sizes !== undefined) updateFields.sizes = data.sizes;
  if (data.colors !== undefined) updateFields.colors = data.colors;
  if (data.material !== undefined) updateFields.material = data.material;
  if (data.brand !== undefined) updateFields.brand = data.brand;
  if (data.tags !== undefined) updateFields.tags = data.tags;
  if (data.fit !== undefined) updateFields.fit = data.fit;
  if (data.care !== undefined) updateFields.care = data.care;
  if (data.details !== undefined) updateFields.details = data.details;
  if (data.isFeatured !== undefined) updateFields.isFeatured = data.isFeatured;
  if (data.isNewArrival !== undefined) {
    updateFields.isNewArrival = data.isNewArrival;
  }
  if (data.isActive !== undefined) updateFields.isActive = data.isActive;
  if (data.stock !== undefined) updateFields.stock = data.stock;
  if (data.variants !== undefined) updateFields.variants = data.variants;

  const updated = await productsCol.findOneAndUpdate(
    { $and: [prodStoreFilter, { _id: objectId }] } as Filter<ProductDocument>,
    { $set: updateFields },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Product not found", 404);
  }

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "PRODUCT_UPDATED",
      resourceType: "product",
      resourceId: updated._id.toHexString(),
      summary: `Updated product "${updated.name}" (${updated.sku})`,
      metadata: { updatedKeys: Object.keys(updateFields) },
    });
  }

  return serializeProduct(updated);
}

export async function deleteProduct(
  id: string,
  adminUser?: PublicUser,
): Promise<{ deleted: true }> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid product ID", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const result = await productsCol.deleteOne({
    $and: [prodStoreFilter, { _id: objectId }],
  } as Filter<ProductDocument>);
  if (result.deletedCount === 0) {
    throw new ServiceError("NOT_FOUND", "Product not found", 404);
  }

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "PRODUCT_DELETED",
      resourceType: "product",
      resourceId: id,
      summary: `Deleted product ${id}`,
    });
  }

  return { deleted: true };
}

export async function listAdminProducts(
  rawQuery: unknown = {},
  adminUser?: PublicUser,
): Promise<{
  products: SerializedProduct[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const parsed = adminProductsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid admin product query parameters",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const query = parsed.data;
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const filter: Filter<ProductDocument> = {};
  pushAndCondition(filter, prodStoreFilter);

  if (query.status === "active") {
    filter.isActive = true;
  } else if (query.status === "inactive") {
    filter.isActive = false;
  }

  if (query.categoryId) {
    const cid = parseObjectId(query.categoryId);
    if (cid) filter.categoryId = cid;
  }

  if (query.search && query.search.length > 0) {
    const safeRegex = new RegExp(escapeRegex(query.search), "i");
    pushAndCondition(filter, {
      $or: [{ name: safeRegex }, { sku: safeRegex }, { slug: safeRegex }],
    });
  }

  const [total, docs] = await Promise.all([
    productsCol.countDocuments(filter),
    productsCol
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
  ]);

  return {
    products: docs.map(serializeProduct),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminProductById(
  id: string,
  adminUser?: PublicUser,
): Promise<SerializedProduct> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid product ID", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const doc = await productsCol.findOne({
    $and: [prodStoreFilter, { _id: objectId }],
  } as Filter<ProductDocument>);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Product not found", 404);
  }

  return serializeProduct(doc);
}

/**
 * Deletes a product if unreferenced by historical orders; otherwise safely
 * archives (`isActive: false`) it so order references remain intact.
 */
export async function deleteOrArchiveAdminProduct(
  id: string,
  adminUser?: PublicUser,
): Promise<{
  action: "deleted" | "archived";
  message: string;
}> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid product ID", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const [productsCol, ordersCol] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
  ]);

  const existingDoc = await productsCol.findOne({
    $and: [prodStoreFilter, { _id: objectId }],
  } as Filter<ProductDocument>);
  if (!existingDoc) {
    throw new ServiceError("NOT_FOUND", "Product not found", 404);
  }

  const orderRefs = await ordersCol.countDocuments({
    "items.productId": objectId,
  });

  if (orderRefs > 0) {
    const archived = await productsCol.findOneAndUpdate(
      { $and: [prodStoreFilter, { _id: objectId }] } as Filter<ProductDocument>,
      { $set: { isActive: false, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!archived) {
      throw new ServiceError("NOT_FOUND", "Product not found", 404);
    }
    if (adminUser) {
      await recordAuditLog({
        storeId: store._id,
        storeName: store.name,
        actor: adminUser,
        action: "PRODUCT_UPDATED",
        resourceType: "product",
        resourceId: id,
        summary: `Archived product "${archived.name}" (referenced in orders)`,
      });
    }
    return {
      action: "archived",
      message:
        "This product is referenced in existing customer orders, so it was safely archived (deactivated) rather than permanently deleted.",
    };
  }

  await deleteProduct(id, adminUser);
  return {
    action: "deleted",
    message: "Product permanently deleted.",
  };
}
