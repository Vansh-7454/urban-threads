import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureAdminManagementIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import {
  notifyAdminInventoryAdjustment,
  notifyProductStockAlert,
} from "@/lib/notifications/dispatcher";
import { clearStockAlertNotificationDedupe } from "@/lib/services/admin-notifications";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import {
  buildStoreScopedFilter,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  adminBulkInventoryUpdateSchema,
  adminInventoryQuerySchema,
  adminInventoryUpdateSchema,
} from "@/lib/validators/admin";
import { escapeRegex } from "@/lib/validators/catalog";
import type {
  AdminInventoryRow,
  InventoryLogDocument,
  SerializedInventoryLog,
  StockHealthStatus,
} from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import type { ProductDocument } from "@/types/catalog";

function computeStockStatus(
  stock: number,
  lowThreshold: number,
): StockHealthStatus {
  if (stock <= 0) return "OUT_OF_STOCK";
  if (stock <= lowThreshold) return "LOW_STOCK";
  return "IN_STOCK";
}

function serializeInventoryLog(
  doc: InventoryLogDocument,
): SerializedInventoryLog {
  return {
    id: doc._id.toHexString(),
    productId: doc.productId.toHexString(),
    productName: doc.productName,
    sku: doc.sku,
    variantSku: doc.variantSku,
    size: doc.size,
    color: doc.color,
    previousStock: doc.previousStock,
    newStock: doc.newStock,
    delta: doc.delta,
    reason: doc.reason,
    adminName: doc.adminName,
    createdAt: doc.createdAt.toISOString(),
  };
}

export interface AdminInventoryListResult {
  rows: AdminInventoryRow[];
  recentLogs: SerializedInventoryLog[];
  summary: {
    totalRows: number;
    inStock: number;
    lowStock: number;
    outOfStock: number;
    lowStockThreshold: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listAdminInventory(
  rawQuery: unknown = {},
  adminUser?: PublicUser,
): Promise<AdminInventoryListResult> {
  if (!isMongoConfigured()) {
    return {
      rows: [],
      recentLogs: [],
      summary: {
        totalRows: 0,
        inStock: 0,
        lowStock: 0,
        outOfStock: 0,
        lowStockThreshold: 5,
      },
      pagination: { page: 1, limit: 30, total: 0, totalPages: 1 },
    };
  }

  const sanitized = sanitizeNoSqlPayload(rawQuery);
  const parsed = adminInventoryQuerySchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid inventory query parameters.",
      400,
      formatZodErrors(parsed.error),
    );
  }
  const query = parsed.data;

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );
  const logStoreFilter = buildStoreScopedFilter<InventoryLogDocument>(
    store._id,
    store.isPrimary,
  );

  await ensureAdminManagementIndexes();
  const [productsCol, logsCol, settings] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
    getStoreSettings(store.slug),
  ]);

  const filter: Filter<ProductDocument> = { $and: [prodStoreFilter] };
  if (query.search && query.search.length > 0) {
    const safeRegex = new RegExp(escapeRegex(query.search), "i");
    filter.$and!.push({
      $or: [
        { name: safeRegex },
        { sku: safeRegex },
        { "variants.sku": safeRegex },
        { categorySlug: safeRegex },
      ],
    });
  }

  const [products, logDocs] = await Promise.all([
    productsCol.find(filter).sort({ stock: 1, name: 1 }).toArray(),
    logsCol.find(logStoreFilter).sort({ createdAt: -1 }).limit(20).toArray(),
  ]);

  const allRows: AdminInventoryRow[] = [];

  for (const prod of products) {
    const prodId = prod._id.toHexString();
    const img = prod.images[0]?.url ?? prod.thumbnail;

    if (prod.variants && prod.variants.length > 0) {
      for (const variant of prod.variants) {
        const matchedColor = prod.colors.find(
          (c) => c.name.toLowerCase() === variant.color.toLowerCase(),
        );
        const status = computeStockStatus(
          variant.stock,
          settings.lowStockThreshold,
        );
        allRows.push({
          rowKey: `${prodId}::${variant.sku}`,
          productId: prodId,
          productName: prod.name,
          productSlug: prod.slug,
          productImage: matchedColor?.image ?? img,
          sku: prod.sku,
          variantSku: variant.sku,
          size: variant.size,
          color: variant.color,
          colorHex: matchedColor?.hex ?? "#302A30",
          availableStock: variant.stock,
          productTotalStock: prod.stock,
          stockStatus: status,
          isActive: prod.isActive,
        });
      }
    } else {
      const status = computeStockStatus(prod.stock, settings.lowStockThreshold);
      allRows.push({
        rowKey: `${prodId}::__product__`,
        productId: prodId,
        productName: prod.name,
        productSlug: prod.slug,
        productImage: img,
        sku: prod.sku,
        variantSku: null,
        size: prod.sizes.join(", ") || "All Sizes",
        color: prod.colors.map((c) => c.name).join(", ") || "Default",
        colorHex: prod.colors[0]?.hex ?? "#302A30",
        availableStock: prod.stock,
        productTotalStock: prod.stock,
        stockStatus: status,
        isActive: prod.isActive,
      });
    }
  }

  let inStock = 0;
  let lowStock = 0;
  let outOfStock = 0;

  for (const r of allRows) {
    if (r.stockStatus === "IN_STOCK") inStock += 1;
    else if (r.stockStatus === "LOW_STOCK") lowStock += 1;
    else outOfStock += 1;
  }

  const filteredRows =
    query.stockFilter === "ALL"
      ? allRows
      : allRows.filter((r) => r.stockStatus === query.stockFilter);

  const start = (query.page - 1) * query.limit;
  const pagedRows = filteredRows.slice(start, start + query.limit);

  return {
    rows: pagedRows,
    recentLogs: logDocs.map(serializeInventoryLog),
    summary: {
      totalRows: allRows.length,
      inStock,
      lowStock,
      outOfStock,
      lowStockThreshold: settings.lowStockThreshold,
    },
    pagination: {
      page: query.page,
      limit: query.limit,
      total: filteredRows.length,
      totalPages: Math.max(1, Math.ceil(filteredRows.length / query.limit)),
    },
  };
}

/**
 * Updates stock safely for either a specific variant (`variantSku`) or product-level
 * stock, keeps total `product.stock` synchronized with variant stock sums, records
 * an immutable `InventoryLogDocument`, and emits low/out-of-stock alerts.
 */
export async function adjustAdminInventoryStock(
  adminUser: PublicUser,
  rawInput: unknown,
): Promise<{
  updatedStock: number;
  productTotalStock: number;
  log: SerializedInventoryLog;
}> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = adminInventoryUpdateSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid stock adjustment payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const data = parsed.data;
  await ensureAdminManagementIndexes();

  const store = await resolveAdminStoreScope(adminUser);
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  const [productsCol, logsCol, settings] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
    getStoreSettings(store.slug),
  ]);

  const productId = new ObjectId(data.productId);
  const product = await productsCol.findOne({
    $and: [prodStoreFilter, { _id: productId }],
  } as Filter<ProductDocument>);
  if (!product) {
    throw new ServiceError("NOT_FOUND", "Product not found.", 404);
  }

  const now = new Date();
  let previousStock = product.stock;
  let nextTotalStock = data.newStock;
  let matchedSize: string | null = data.size ?? null;
  let matchedColor: string | null = data.color ?? null;

  if (data.variantSku && product.variants && product.variants.length > 0) {
    const idx = product.variants.findIndex((v) => v.sku === data.variantSku);
    if (idx < 0 || !product.variants[idx]) {
      throw new ServiceError(
        "NOT_FOUND",
        `Variant "${data.variantSku}" not found on ${product.name}.`,
        404,
      );
    }

    previousStock = product.variants[idx].stock;
    matchedSize = product.variants[idx].size;
    matchedColor = product.variants[idx].color;

    const updatedVariants = product.variants.map((v, i) =>
      i === idx ? { ...v, stock: data.newStock } : v,
    );
    nextTotalStock = updatedVariants.reduce((sum, v) => sum + v.stock, 0);

    await productsCol.updateOne(
      { _id: productId },
      {
        $set: {
          variants: updatedVariants,
          stock: nextTotalStock,
          updatedAt: now,
        },
      },
    );
  } else {
    await productsCol.updateOne(
      { _id: productId },
      {
        $set: {
          stock: data.newStock,
          updatedAt: now,
        },
      },
    );
  }

  const logDoc: InventoryLogDocument = {
    _id: new ObjectId(),
    storeId: store._id,
    productId,
    productName: product.name,
    sku: product.sku,
    variantSku: data.variantSku ?? null,
    size: matchedSize,
    color: matchedColor,
    previousStock,
    newStock: data.newStock,
    delta: data.newStock - previousStock,
    reason: data.reason,
    adminId: adminUser.id,
    adminName: adminUser.fullName,
    createdAt: now,
  };

  await logsCol.insertOne(logDoc);
  const serializedLog = serializeInventoryLog(logDoc);

  // Trigger or clear stock notifications & emit inventory audit alert
  const pidHex = productId.toHexString();
  void notifyAdminInventoryAdjustment(serializedLog);

  if (nextTotalStock <= settings.lowStockThreshold) {
    void notifyProductStockAlert({
      productIdHex: pidHex,
      productName: product.name,
      sku: product.sku,
      stock: nextTotalStock,
      lowStockThreshold: settings.lowStockThreshold,
    });
  } else {
    void clearStockAlertNotificationDedupe(pidHex);
  }

  await recordAuditLog({
    storeId: store._id,
    storeName: store.name,
    actor: adminUser,
    action: "INVENTORY_ADJUSTED",
    resourceType: "inventory",
    resourceId: data.variantSku ?? product.sku,
    summary: `Adjusted stock for ${product.name} (${previousStock} -> ${data.newStock}): ${data.reason}`,
    metadata: {
      productId: data.productId,
      variantSku: data.variantSku ?? null,
      previousStock,
      newStock: data.newStock,
    },
  });

  return {
    updatedStock: data.newStock,
    productTotalStock: nextTotalStock,
    log: serializedLog,
  };
}

/**
 * Bulk-adjusts stock counts for multiple products/variants in a single warehouse
 * batch, keeping each product's aggregate `stock` synchronized with its variants,
 * recording immutable `InventoryLogDocument` rows, and updating stock alerts.
 */
export async function bulkAdjustAdminInventoryStock(
  adminUser: PublicUser,
  rawInput: unknown,
): Promise<{
  updatedCount: number;
  logs: SerializedInventoryLog[];
}> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = adminBulkInventoryUpdateSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid bulk stock update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = await resolveAdminStoreScope(adminUser);
  const prodStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );

  await ensureAdminManagementIndexes();
  const [productsCol, logsCol, settings] = await Promise.all([
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
    getStoreSettings(store.slug),
  ]);

  const uniqueProductIds = Array.from(
    new Set(parsed.data.items.map((item) => item.productId)),
  ).map((id) => new ObjectId(id));
  const productDocs = await productsCol
    .find({
      $and: [prodStoreFilter, { _id: { $in: uniqueProductIds } }],
    } as Filter<ProductDocument>)
    .toArray();
  const productById = new Map<string, ProductDocument>();
  for (const p of productDocs) productById.set(p._id.toHexString(), p);

  const now = new Date();
  const logDocs: InventoryLogDocument[] = [];
  const modifiedProductIds = new Set<string>();

  for (const entry of parsed.data.items) {
    const product = productById.get(entry.productId);
    if (!product) {
      throw new ServiceError(
        "NOT_FOUND",
        `Product ${entry.productId} not found.`,
        404,
      );
    }

    if (entry.variantSku && product.variants && product.variants.length > 0) {
      const idx = product.variants.findIndex((v) => v.sku === entry.variantSku);
      if (idx < 0 || !product.variants[idx]) {
        throw new ServiceError(
          "NOT_FOUND",
          `Variant "${entry.variantSku}" not found on ${product.name}.`,
          404,
        );
      }
      const targetVariant = product.variants[idx];
      const prev = targetVariant.stock;
      const updatedVariants = product.variants.map((v, i) =>
        i === idx ? { ...v, stock: entry.newStock } : v,
      );
      product.variants = updatedVariants;
      product.stock = updatedVariants.reduce((sum, v) => sum + v.stock, 0);
      modifiedProductIds.add(entry.productId);

      logDocs.push({
        _id: new ObjectId(),
        storeId: store._id,
        productId: product._id,
        productName: product.name,
        sku: product.sku,
        variantSku: entry.variantSku,
        size: targetVariant.size,
        color: targetVariant.color,
        previousStock: prev,
        newStock: entry.newStock,
        delta: entry.newStock - prev,
        reason: parsed.data.reason,
        adminId: adminUser.id,
        adminName: adminUser.fullName,
        createdAt: now,
      });
    } else {
      const prev = product.stock;
      product.stock = entry.newStock;
      modifiedProductIds.add(entry.productId);

      logDocs.push({
        _id: new ObjectId(),
        storeId: store._id,
        productId: product._id,
        productName: product.name,
        sku: product.sku,
        variantSku: null,
        size: null,
        color: null,
        previousStock: prev,
        newStock: entry.newStock,
        delta: entry.newStock - prev,
        reason: parsed.data.reason,
        adminId: adminUser.id,
        adminName: adminUser.fullName,
        createdAt: now,
      });
    }
  }

  for (const pidHex of modifiedProductIds) {
    const product = productById.get(pidHex);
    if (!product) continue;

    await productsCol.updateOne(
      { _id: product._id },
      {
        $set: {
          stock: product.stock,
          ...(product.variants ? { variants: product.variants } : {}),
          updatedAt: now,
        },
      },
    );

    if (product.stock <= settings.lowStockThreshold) {
      void notifyProductStockAlert({
        productIdHex: pidHex,
        productName: product.name,
        sku: product.sku,
        stock: product.stock,
        lowStockThreshold: settings.lowStockThreshold,
      });
    } else {
      void clearStockAlertNotificationDedupe(pidHex);
    }
  }

  if (logDocs.length > 0) {
    await logsCol.insertMany(logDocs);
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "INVENTORY_BULK_UPDATED",
      resourceType: "inventory",
      resourceId: `${logDocs.length}-items`,
      summary: `Bulk adjusted stock for ${logDocs.length} SKU line(s): ${parsed.data.reason}`,
      metadata: { updatedCount: logDocs.length },
    });
  }

  return {
    updatedCount: logDocs.length,
    logs: logDocs.map(serializeInventoryLog),
  };
}

/**
 * Appends automated system stock-movement logs (order placement / cancellation)
 * using live post-mutation stock levels from MongoDB without blocking caller flows.
 */
export async function recordAutomatedOrderInventoryLogs(params: {
  orderNumber: string;
  direction: "deduct" | "restore";
  reason: string;
  actorName: string;
  actorId: string;
  items: Array<{
    productId: ObjectId;
    productName: string;
    variantSku: string | null;
    selectedSize: string;
    selectedColor: string;
    quantity: number;
  }>;
}): Promise<void> {
  if (!isMongoConfigured() || params.items.length === 0) return;

  try {
    await ensureAdminManagementIndexes();
    const [productsCol, logsCol, settings] = await Promise.all([
      getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
      getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
      getStoreSettings(),
    ]);

    const productIds = Array.from(
      new Set(params.items.map((i) => i.productId.toHexString())),
    ).map((id) => new ObjectId(id));
    const docs = await productsCol
      .find({ _id: { $in: productIds } })
      .toArray();
    const byId = new Map<string, ProductDocument>();
    for (const d of docs) byId.set(d._id.toHexString(), d);

    const now = new Date();
    const logs: InventoryLogDocument[] = [];

    for (const item of params.items) {
      const prod = byId.get(item.productId.toHexString());
      if (!prod) continue;

      const variant = item.variantSku
        ? prod.variants?.find((v) => v.sku === item.variantSku)
        : undefined;
      const newStock = variant ? variant.stock : prod.stock;
      const delta =
        params.direction === "deduct" ? -item.quantity : item.quantity;
      const previousStock = Math.max(0, newStock - delta);

      logs.push({
        _id: new ObjectId(),
        productId: prod._id,
        productName: prod.name,
        sku: prod.sku,
        variantSku: item.variantSku,
        size: item.selectedSize,
        color: item.selectedColor,
        previousStock,
        newStock,
        delta,
        reason: params.reason,
        adminId: params.actorId,
        adminName: params.actorName,
        createdAt: now,
      });

      if (
        params.direction === "restore" &&
        prod.stock > settings.lowStockThreshold
      ) {
        void clearStockAlertNotificationDedupe(prod._id.toHexString());
      }
    }

    if (logs.length > 0) {
      await logsCol.insertMany(logs);
    }
  } catch (error) {
    console.error("[Inventory Automation] Failed recording order movement logs:", error);
  }
}
