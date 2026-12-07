import "server-only";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { getCollection } from "@/lib/mongodb";
import { recordAuditLog } from "@/lib/services/audit";
import {
  buildStoreScopedFilter,
  enforceStorePlanLimit,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import type { PublicUser } from "@/types/auth";
import {
  serializeCategory,
  type CategoryDocument,
  type ProductDocument,
  type SerializedCategory,
} from "@/types/catalog";
import {
  createCategorySchema,
  parseObjectId,
  slugParamSchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@/lib/validators/catalog";
import { formatZodErrors } from "@/lib/validation";
import { ServiceError } from "@/lib/services/errors";

const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  "mens-clothing": "men",
  "womens-clothing": "women",
};

function resolveCategorySlugAlias(slug: string): string {
  const normalized = slug.trim().toLowerCase();
  return CATEGORY_SLUG_ALIASES[normalized] ?? normalized;
}

/**
 * Returns all active categories ordered by displayOrder, with child categories
 * nested on their parent where parentId is set.
 */
export async function getActiveCategories(
  storeSlugOrId?: string | null,
): Promise<SerializedCategory[]> {
  const store = await resolvePublicStoreScope(storeSlugOrId);
  const storeFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );
  const collection = await getCollection<CategoryDocument>(
    COLLECTIONS.CATEGORIES,
  );
  const docs = await collection
    .find({ ...storeFilter, isActive: true })
    .sort({ displayOrder: 1, name: 1 })
    .toArray();

  const serialized = docs.map((doc) => serializeCategory(doc));
  const byId = new Map<string, SerializedCategory>();

  for (const cat of serialized) {
    byId.set(cat.id, { ...cat, children: [] });
  }

  for (const cat of byId.values()) {
    if (cat.parentId) {
      const parent = byId.get(cat.parentId);
      if (parent) {
        parent.children = [...(parent.children ?? []), cat];
      }
    }
  }

  return Array.from(byId.values());
}

/**
 * Fetches a single active category by slug, including its active child
 * categories and active product count.
 */
export async function getActiveCategoryBySlug(
  slug: string,
  storeSlugOrId?: string | null,
): Promise<{
  category: SerializedCategory;
  children: SerializedCategory[];
  productCount: number;
} | null> {
  const canonicalSlug = resolveCategorySlugAlias(slug);
  const parsed = slugParamSchema.safeParse(canonicalSlug);
  if (!parsed.success) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Invalid category slug",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = await resolvePublicStoreScope(storeSlugOrId);
  const catStoreFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const [categoriesCol, productsCol] = await Promise.all([
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
  ]);

  const doc = await categoriesCol.findOne({
    ...catStoreFilter,
    slug: parsed.data,
    isActive: true,
  });

  if (!doc) return null;

  const [childDocs, productCount] = await Promise.all([
    categoriesCol
      .find({ ...catStoreFilter, parentId: doc._id, isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .toArray(),
    productsCol.countDocuments({
      $and: [
        prodStoreFilter,
        {
          isActive: true,
          $or: [
            { categoryId: doc._id },
            { categorySlug: doc.slug },
            { tags: doc.slug },
          ],
        },
      ],
    }),
  ]);

  const children = childDocs.map((c) => serializeCategory(c));
  const category: SerializedCategory = {
    ...serializeCategory(doc),
    children,
  };

  return { category, children, productCount };
}

/* ============================================================================
 * Admin Management Preparation (Server-only; NOT exposed via public API routes)
 * ============================================================================ */

export async function createCategory(
  rawInput: CreateCategoryInput,
  adminUser?: PublicUser,
): Promise<SerializedCategory> {
  const parsed = createCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid category payload",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  await enforceStorePlanLimit(store, "categories");

  const storeFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );
  const data = parsed.data;
  const collection = await getCollection<CategoryDocument>(
    COLLECTIONS.CATEGORIES,
  );

  let parentObjectId: ObjectId | null = null;
  if (data.parentId) {
    parentObjectId = parseObjectId(data.parentId);
    if (!parentObjectId) {
      throw new ServiceError("BAD_REQUEST", "Invalid parentId", 400);
    }
    const parentExists = await collection.findOne({
      ...storeFilter,
      _id: parentObjectId,
    });
    if (!parentExists) {
      throw new ServiceError("NOT_FOUND", "Parent category not found", 404);
    }
  }

  const existing = await collection.findOne({
    ...storeFilter,
    slug: data.slug,
  });
  if (existing) {
    throw new ServiceError(
      "CONFLICT",
      "A category with this slug already exists",
      409,
    );
  }

  const now = new Date();
  const doc: CategoryDocument = {
    _id: new ObjectId(),
    storeId: store._id,
    name: data.name,
    slug: data.slug,
    description: data.description,
    image: data.image,
    parentId: parentObjectId,
    isActive: data.isActive,
    displayOrder: data.displayOrder,
    createdAt: now,
    updatedAt: now,
  };

  await collection.insertOne(doc);

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "CATEGORY_CREATED",
      resourceType: "category",
      resourceId: doc._id.toHexString(),
      summary: `Created category "${doc.name}" (${doc.slug})`,
    });
  }

  return serializeCategory(doc);
}

export async function updateCategory(
  id: string,
  rawInput: UpdateCategoryInput,
  adminUser?: PublicUser,
): Promise<SerializedCategory> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid category ID", 400);
  }

  const parsed = updateCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid category update payload",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const storeFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );
  const data = parsed.data;
  const collection = await getCollection<CategoryDocument>(
    COLLECTIONS.CATEGORIES,
  );

  const updateFields: Partial<CategoryDocument> = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) updateFields.name = data.name;
  if (data.description !== undefined) updateFields.description = data.description;
  if (data.image !== undefined) updateFields.image = data.image;
  if (data.isActive !== undefined) updateFields.isActive = data.isActive;
  if (data.displayOrder !== undefined) {
    updateFields.displayOrder = data.displayOrder;
  }

  if (data.slug !== undefined) {
    const duplicate = await collection.findOne({
      ...storeFilter,
      slug: data.slug,
      _id: { $ne: objectId },
    });
    if (duplicate) {
      throw new ServiceError(
        "CONFLICT",
        "Another category already uses this slug",
        409,
      );
    }
    updateFields.slug = data.slug;
  }

  if (data.parentId !== undefined) {
    if (data.parentId === null) {
      updateFields.parentId = null;
    } else {
      const parentObjectId = parseObjectId(data.parentId);
      if (!parentObjectId || parentObjectId.equals(objectId)) {
        throw new ServiceError("BAD_REQUEST", "Invalid parent category", 400);
      }
      const parentExists = await collection.findOne({
        ...storeFilter,
        _id: parentObjectId,
      });
      if (!parentExists) {
        throw new ServiceError("NOT_FOUND", "Parent category not found", 404);
      }
      updateFields.parentId = parentObjectId;
    }
  }

  const updated: WithId<CategoryDocument> | null =
    await collection.findOneAndUpdate(
      { $and: [storeFilter, { _id: objectId }] } as Filter<CategoryDocument>,
      { $set: updateFields },
      { returnDocument: "after" },
    );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Category not found", 404);
  }

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "CATEGORY_UPDATED",
      resourceType: "category",
      resourceId: updated._id.toHexString(),
      summary: `Updated category "${updated.name}"`,
    });
  }

  return serializeCategory(updated);
}

/**
 * Deletes a category only if no products or child categories reference it.
 */
export async function deleteCategory(
  id: string,
  adminUser?: PublicUser,
): Promise<{ deleted: true }> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid category ID", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const catStoreFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );

  const [categoriesCol, productsCol] = await Promise.all([
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
  ]);

  const [linkedProducts, childCategories] = await Promise.all([
    productsCol.countDocuments({ categoryId: objectId }),
    categoriesCol.countDocuments({ parentId: objectId }),
  ]);

  if (linkedProducts > 0) {
    throw new ServiceError(
      "CONFLICT",
      "Cannot delete category while products reference it",
      409,
    );
  }

  if (childCategories > 0) {
    throw new ServiceError(
      "CONFLICT",
      "Cannot delete category while child categories reference it",
      409,
    );
  }

  const result = await categoriesCol.deleteOne({
    $and: [catStoreFilter, { _id: objectId }],
  } as Filter<CategoryDocument>);
  if (result.deletedCount === 0) {
    throw new ServiceError("NOT_FOUND", "Category not found", 404);
  }

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "CATEGORY_DELETED",
      resourceType: "category",
      resourceId: id,
      summary: `Deleted category ${id}`,
    });
  }

  return { deleted: true };
}

export interface AdminCategoryItem extends SerializedCategory {
  productCount: number;
}

export async function listAdminCategories(
  adminUser?: PublicUser,
): Promise<AdminCategoryItem[]> {
  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const catFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );
  const prodFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const [categoriesCol, productsCol] = await Promise.all([
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
  ]);

  const [docs, countsAgg] = await Promise.all([
    categoriesCol.find(catFilter).sort({ displayOrder: 1, name: 1 }).toArray(),
    productsCol
      .aggregate<{ _id: ObjectId; count: number }>([
        { $match: prodFilter },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const countById = new Map<string, number>();
  for (const row of countsAgg) {
    if (row._id) {
      countById.set(row._id.toHexString(), row.count);
    }
  }

  return docs.map((doc) => ({
    ...serializeCategory(doc),
    productCount: countById.get(doc._id.toHexString()) ?? 0,
  }));
}

export async function deleteAdminCategoryWithOptionalReassign(
  id: string,
  reassignToCategoryId?: string | null,
  adminUser?: PublicUser,
): Promise<{ deleted: true; reassignedProducts: number }> {
  const objectId = parseObjectId(id);
  if (!objectId) {
    throw new ServiceError("BAD_REQUEST", "Invalid category ID", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const catFilter = buildStoreScopedFilter<CategoryDocument>(
    store._id,
    store.isPrimary,
  );

  const [categoriesCol, productsCol] = await Promise.all([
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
  ]);

  let reassignedProducts = 0;

  if (reassignToCategoryId) {
    const targetId = parseObjectId(reassignToCategoryId);
    if (!targetId || targetId.equals(objectId)) {
      throw new ServiceError(
        "BAD_REQUEST",
        "Please select a valid target category for reassignment.",
        400,
      );
    }
    const targetCategory = await categoriesCol.findOne({
      $and: [catFilter, { _id: targetId }],
    } as Filter<CategoryDocument>);
    if (!targetCategory) {
      throw new ServiceError("NOT_FOUND", "Target category not found.", 404);
    }

    const updateRes = await productsCol.updateMany(
      { categoryId: objectId },
      {
        $set: {
          categoryId: targetCategory._id,
          categorySlug: targetCategory.slug,
          updatedAt: new Date(),
        },
      },
    );
    reassignedProducts = updateRes.modifiedCount;
  }

  await deleteCategory(id, adminUser);
  return { deleted: true, reassignedProducts };
}
