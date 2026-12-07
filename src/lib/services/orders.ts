import "server-only";
import crypto from "node:crypto";
import {
  MongoServerError,
  ObjectId,
  type ClientSession,
  type Filter,
} from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import {
  ensureAddressIndexes,
  ensureCartAndWishlistIndexes,
  ensureOrderIndexes,
} from "@/lib/db/indexes";
import { getCollection, getMongoClient } from "@/lib/mongodb";
import {
  notifyOrderCancelled,
  notifyOrderPlaced,
  notifyOrderShippingUpdated,
  notifyOrderStatusChanged,
  notifyProductStockAlert,
} from "@/lib/notifications/dispatcher";
import { getCustomerAddressById } from "@/lib/services/addresses";
import { recordAutomatedOrderInventoryLogs } from "@/lib/services/admin-inventory";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { recordAuditLog } from "@/lib/services/audit";
import {
  buildStoreScopedFilter,
  enforceStorePlanLimit,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import {
  evaluateCouponForUser,
  recordCouponRedemption,
  type EvaluatedCouponResult,
} from "@/lib/services/coupons";
import {
  awardLoyaltyPointsForDeliveredOrder,
  evaluateLoyaltyRedemption,
  redeemLoyaltyPointsForOrder,
  reverseRedeemedLoyaltyPoints,
} from "@/lib/services/loyalty";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { addressInputSchema } from "@/lib/validators/address";
import { escapeRegex } from "@/lib/validators/catalog";
import {
  adminOrdersQuerySchema,
  adminUpdateOrderStatusSchema,
  adminUpdatePaymentSchema,
  adminUpdateShippingSchema,
  cancelOrderSchema,
  createOrderSchema,
  customerOrdersQuerySchema,
  orderNumberParamSchema,
} from "@/lib/validators/order";
import type { PublicUser } from "@/types/auth";
import type { CartDocument } from "@/types/cart";
import type { ProductDocument } from "@/types/catalog";
import {
  ALLOWED_ORDER_STATUS_TRANSITIONS,
  canCustomerCancelOrder,
  CUSTOMER_CANCELLABLE_STATUSES,
  isAllowedOrderStatusTransition,
  ORDER_STATUS_LABELS,
  serializeAdminOrder,
  serializeCustomerOrder,
  type OrderDocument,
  type OrderItemSnapshot,
  type OrderStatus,
  type SerializedAdminOrder,
  type SerializedCustomerOrder,
} from "@/types/order";

const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid order request payload.";
    throw new ServiceError("VALIDATION_ERROR", firstIssue, 400, formatted);
  }
  return parsed.data;
}

function parseUserObjectId(userId: string): ObjectId {
  if (!ObjectId.isValid(userId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }
  return new ObjectId(userId);
}

function parseOrderNumber(rawOrderNumber: string): string {
  const parsed = orderNumberParamSchema.safeParse(rawOrderNumber);
  if (!parsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid order number format.", 400);
  }
  return parsed.data;
}

async function assertOrdersDbReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Order management requires MongoDB configuration. Please set MONGODB_URI in your environment.",
      503,
    );
  }
  await Promise.all([
    ensureOrderIndexes(),
    ensureCartAndWishlistIndexes(),
    ensureAddressIndexes(),
  ]);
}

function generateOrderNumber(now = new Date()): string {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += ORDER_CODE_ALPHABET[(bytes[i] ?? 0) % ORDER_CODE_ALPHABET.length];
  }
  return `UT-${yyyy}${mm}${dd}-${suffix}`;
}

function isTransactionsUnsupportedError(error: unknown): boolean {
  if (error instanceof MongoServerError) {
    if (error.code === 20 || error.codeName === "IllegalOperation") {
      return true;
    }
  }
  if (error instanceof Error) {
    return /Transaction numbers are only allowed on a replica set member or mongos|transactions are not supported/i.test(
      error.message,
    );
  }
  return false;
}

/**
 * Executes `transactionalFn(session)` inside a MongoDB multi-document transaction
 * when running against MongoDB Atlas / a replica set, or transparently falls back
 * to `standaloneFallbackFn()` (with atomic conditional updates and compensating
 * rollback) on standalone local MongoDB nodes.
 */
async function runWithTransactionOrFallback<T>(
  transactionalFn: (session: ClientSession) => Promise<T>,
  standaloneFallbackFn: () => Promise<T>,
): Promise<T> {
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    let output!: T;
    await session.withTransaction(async () => {
      output = await transactionalFn(session);
    });
    return output;
  } catch (error) {
    if (isTransactionsUnsupportedError(error)) {
      return standaloneFallbackFn();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

interface PreparedStockMutation {
  item: OrderItemSnapshot;
  hasVariantRecord: boolean;
}

async function deductSingleItemStock(
  item: OrderItemSnapshot,
  hasVariantRecord: boolean,
  now: Date,
  session?: ClientSession,
): Promise<boolean> {
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );

  if (hasVariantRecord) {
    const res = await productsCol.updateOne(
      {
        _id: item.productId,
        isActive: true,
        stock: { $gte: item.quantity },
        variants: {
          $elemMatch: {
            size: item.selectedSize,
            color: item.selectedColor,
            stock: { $gte: item.quantity },
          },
        },
      },
      {
        $inc: {
          stock: -item.quantity,
          "variants.$.stock": -item.quantity,
        },
        $set: { updatedAt: now },
      },
      session ? { session } : undefined,
    );
    return res.modifiedCount === 1;
  }

  const res = await productsCol.updateOne(
    {
      _id: item.productId,
      isActive: true,
      stock: { $gte: item.quantity },
    },
    {
      $inc: { stock: -item.quantity },
      $set: { updatedAt: now },
    },
    session ? { session } : undefined,
  );
  return res.modifiedCount === 1;
}

async function restoreSingleItemStock(
  item: OrderItemSnapshot,
  now: Date,
  session?: ClientSession,
): Promise<void> {
  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );

  if (item.variantSku) {
    const variantRes = await productsCol.updateOne(
      {
        _id: item.productId,
        variants: {
          $elemMatch: {
            size: item.selectedSize,
            color: item.selectedColor,
          },
        },
      },
      {
        $inc: {
          stock: item.quantity,
          "variants.$.stock": item.quantity,
        },
        $set: { updatedAt: now },
      },
      session ? { session } : undefined,
    );

    if (variantRes.modifiedCount === 1) {
      return;
    }
  }

  await productsCol.updateOne(
    { _id: item.productId },
    {
      $inc: { stock: item.quantity },
      $set: { updatedAt: now },
    },
    session ? { session } : undefined,
  );
}

/**
 * Places a real Cash on Delivery order from the authenticated customer's
 * server-side MongoDB cart:
 * - Enforces per-user idempotency (`idempotencyKey`) to prevent duplicate orders.
 * - Verifies address ownership and freezes an immutable `shippingAddressSnapshot`.
 * - Fetches live MongoDB product prices and verifies variant + aggregate stock.
 * - Atomically deducts stock, saves the order (`paymentStatus: "PENDING"`,
 *   `orderStatus: "PLACED"`), and clears the customer's cart only upon success.
 */
export async function placeCustomerOrder(
  user: PublicUser,
  rawInput: unknown,
  storeSlugOrId?: string | null,
): Promise<{ order: SerializedCustomerOrder; idempotentReplay: boolean }> {
  const userId = parseUserObjectId(user.id);
  const data = parsePayload(createOrderSchema, rawInput);
  await assertOrdersDbReady();

  if (!SITE_CONFIG.payment.codEnabled) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Cash on Delivery is currently disabled.",
      400,
    );
  }

  const store = await resolvePublicStoreScope(data.store ?? storeSlugOrId);
  if (store.status === "SUSPENDED") {
    throw new ServiceError(
      "FORBIDDEN",
      "This store is currently suspended and cannot accept new orders.",
      403,
    );
  }
  await enforceStorePlanLimit(store, "orders");

  const cartFilter: Filter<CartDocument> = store.isPrimary
    ? {
        userId,
        $or: [
          { storeId: store._id },
          { storeId: { $exists: false } },
          { storeId: null },
        ],
      }
    : { userId, storeId: store._id };

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);

  // 1. Idempotency check: if this key already succeeded for this customer, return existing order
  const existingIdempotentOrder = await ordersCol.findOne({
    userId,
    idempotencyKey: data.idempotencyKey,
  });
  if (existingIdempotentOrder) {
    return {
      order: serializeCustomerOrder(existingIdempotentOrder),
      idempotentReplay: true,
    };
  }

  // 2. Validate selected delivery address ownership & completeness
  const selectedAddress = await getCustomerAddressById(user.id, data.addressId);
  const addressValidation = addressInputSchema.safeParse({
    fullName: selectedAddress.fullName,
    phoneNumber: selectedAddress.phoneNumber,
    pincode: selectedAddress.pincode,
    state: selectedAddress.state,
    city: selectedAddress.city,
    locality: selectedAddress.locality,
    houseNumberOrBuilding: selectedAddress.houseNumberOrBuilding,
    landmark: selectedAddress.landmark,
    addressType: selectedAddress.addressType,
    isDefault: selectedAddress.isDefault,
  });

  if (!addressValidation.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Your selected delivery address is incomplete. Please edit the address before placing your order.",
      400,
      formatZodErrors(addressValidation.error),
    );
  }

  // 3. Retrieve customer's server-side MongoDB cart
  const cartsCol = await getCollection<CartDocument>(COLLECTIONS.CARTS);
  const cartDoc = await cartsCol.findOne(cartFilter);

  if (!cartDoc || cartDoc.items.length === 0) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Your shopping bag is empty. Add items to your bag before placing an order.",
      400,
    );
  }

  // 4. Fetch live products and validate availability, variants, stock, and prices
  const uniqueProductIds = Array.from(
    new Map(
      cartDoc.items.map((i) => [i.productId.toHexString(), i.productId]),
    ).values(),
  );

  const productsCol = await getCollection<ProductDocument>(
    COLLECTIONS.PRODUCTS,
  );
  const productDocs = await productsCol
    .find({ _id: { $in: uniqueProductIds } })
    .toArray();

  const productById = new Map<string, ProductDocument>();
  for (const doc of productDocs) {
    productById.set(doc._id.toHexString(), doc);
  }

  // Track cumulative product-level stock across multiple variants of the same product
  const cumulativeQtyByProductId = new Map<string, number>();
  const preparedMutations: PreparedStockMutation[] = [];
  let subtotal = 0;
  let mrpTotal = 0;

  for (const cartLine of cartDoc.items) {
    const productHex = cartLine.productId.toHexString();
    const productDoc = productById.get(productHex);

    if (
      !productDoc ||
      !productDoc.isActive ||
      (!store.isPrimary && (!productDoc.storeId || !productDoc.storeId.equals(store._id)))
    ) {
      throw new ServiceError(
        "BAD_REQUEST",
        `${cartLine.productName} is no longer available. Please return to your bag to review updated items.`,
        400,
      );
    }

    if (cartLine.quantity < 1) {
      throw new ServiceError("BAD_REQUEST", "Invalid item quantity in bag.", 400);
    }

    // Validate selected size
    let canonicalSize = cartLine.selectedSize.trim();
    if (productDoc.sizes.length > 0) {
      const matchedSize = productDoc.sizes.find(
        (s) => s.trim().toLowerCase() === canonicalSize.toLowerCase(),
      );
      if (!matchedSize) {
        throw new ServiceError(
          "BAD_REQUEST",
          `Size "${cartLine.selectedSize}" is no longer available for ${productDoc.name}.`,
          400,
        );
      }
      canonicalSize = matchedSize;
    }

    // Validate selected colour
    let canonicalColorName = cartLine.selectedColor.trim();
    let canonicalColorHex = cartLine.selectedColorHex || "#302A30";
    let colorImage: string | undefined;

    if (productDoc.colors.length > 0) {
      const matchedColor = productDoc.colors.find(
        (c) =>
          c.name.trim().toLowerCase() === canonicalColorName.toLowerCase(),
      );
      if (!matchedColor) {
        throw new ServiceError(
          "BAD_REQUEST",
          `Colour "${cartLine.selectedColor}" is no longer available for ${productDoc.name}.`,
          400,
        );
      }
      canonicalColorName = matchedColor.name;
      canonicalColorHex = matchedColor.hex;
      colorImage = matchedColor.image;
    }

    let hasVariantRecord = false;
    let variantSku: string | null = null;
    let availableVariantStock = productDoc.stock;

    if (productDoc.variants && productDoc.variants.length > 0) {
      const matchedVariant = productDoc.variants.find(
        (v) =>
          v.size.trim().toLowerCase() === canonicalSize.toLowerCase() &&
          v.color.trim().toLowerCase() === canonicalColorName.toLowerCase(),
      );
      if (!matchedVariant) {
        throw new ServiceError(
          "BAD_REQUEST",
          `${productDoc.name} (${canonicalSize}, ${canonicalColorName}) is unavailable.`,
          400,
        );
      }
      hasVariantRecord = true;
      variantSku = matchedVariant.sku;
      availableVariantStock = matchedVariant.stock;
    }

    const totalProductRequested =
      (cumulativeQtyByProductId.get(productHex) ?? 0) + cartLine.quantity;
    cumulativeQtyByProductId.set(productHex, totalProductRequested);

    if (
      cartLine.quantity > availableVariantStock ||
      totalProductRequested > productDoc.stock
    ) {
      throw new ServiceError(
        "BAD_REQUEST",
        availableVariantStock <= 0
          ? `${productDoc.name} (${canonicalSize}) is currently out of stock.`
          : `Insufficient stock for ${productDoc.name} (${canonicalSize}). Only ${Math.min(availableVariantStock, productDoc.stock)} available.`,
        400,
      );
    }

    const unitPrice = productDoc.price;
    const mrpPrice =
      productDoc.compareAtPrice && productDoc.compareAtPrice > unitPrice
        ? productDoc.compareAtPrice
        : unitPrice;
    const itemSubtotal = unitPrice * cartLine.quantity;

    subtotal += itemSubtotal;
    mrpTotal += mrpPrice * cartLine.quantity;

    const snapshotImage =
      colorImage ??
      productDoc.images[0]?.url ??
      productDoc.thumbnail ??
      cartLine.productImage;

    preparedMutations.push({
      hasVariantRecord,
      item: {
        productId: productDoc._id,
        variantSku,
        productName: productDoc.name,
        productSlug: productDoc.slug,
        productImage: snapshotImage,
        selectedSize: canonicalSize,
        selectedColor: canonicalColorName,
        selectedColorHex: canonicalColorHex,
        quantity: cartLine.quantity,
        mrpPrice,
        unitPrice,
        itemSubtotal,
      },
    });
  }

  const settings = await getStoreSettings(store.slug);

  let evaluatedCoupon: EvaluatedCouponResult | null = null;
  if (data.couponCode) {
    evaluatedCoupon = await evaluateCouponForUser({
      authenticatedUserId: user.id,
      rawCode: data.couponCode,
      cartSubtotal: subtotal,
    });
  }

  const catalogSavings = Math.max(0, mrpTotal - subtotal);
  const couponDiscount = evaluatedCoupon ? evaluatedCoupon.discountAmount : 0;
  const afterCouponSubtotal = Math.max(0, subtotal - couponDiscount);

  const loyaltyEval =
    data.redeemLoyaltyPoints > 0
      ? await evaluateLoyaltyRedemption({
          userIdHex: user.id,
          eligibleSubtotalInr: afterCouponSubtotal,
          requestedPoints: data.redeemLoyaltyPoints,
        })
      : { pointsApplied: 0, discountAmountInr: 0, availableBalance: 0, maxRedeemablePoints: 0 };

  const loyaltyPointsRedeemed = loyaltyEval.pointsApplied;
  const loyaltyDiscount = loyaltyEval.discountAmountInr;
  const discountedSubtotal = Math.max(0, afterCouponSubtotal - loyaltyDiscount);
  const discount = catalogSavings + couponDiscount + loyaltyDiscount;
  const shippingCharge =
    discountedSubtotal >= settings.freeShippingThreshold
      ? 0
      : settings.shippingCharge;
  const totalAmount = discountedSubtotal + shippingCharge;
  const now = new Date();

  const buildOrderDoc = (orderNumber: string): OrderDocument => ({
    _id: new ObjectId(),
    storeId: store._id,
    orderNumber,
    idempotencyKey: data.idempotencyKey,
    userId,
    customerSnapshot: {
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
    },
    items: preparedMutations.map((m) => m.item),
    shippingAddressSnapshot: {
      fullName: selectedAddress.fullName,
      phoneNumber: selectedAddress.phoneNumber,
      pincode: selectedAddress.pincode,
      state: selectedAddress.state,
      city: selectedAddress.city,
      locality: selectedAddress.locality,
      houseNumberOrBuilding: selectedAddress.houseNumberOrBuilding,
      landmark: selectedAddress.landmark,
      addressType: selectedAddress.addressType,
    },
    subtotal,
    discount,
    loyaltyPointsRedeemed,
    loyaltyDiscount,
    shippingCharge,
    totalAmount,
    currency: "INR",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    paymentCollectedAt: null,
    paymentUpdatedBy: null,
    orderStatus: "PLACED",
    statusHistory: [
      {
        status: "PLACED",
        timestamp: now,
        updatedByRole: "customer",
        updatedById: user.id,
        updatedByName: user.fullName,
        note: "Cash on Delivery order placed",
      },
    ],
    internalNotes: [],
    shippingInfo: {
      courierName: null,
      trackingNumber: null,
      trackingUrl: null,
      shippedAt: null,
      estimatedDeliveryDate: null,
      deliveredAt: null,
    },
    cancellation: null,
    inventoryDeducted: true,
    createdAt: now,
    updatedAt: now,
  });

  // 5. Execute stock deduction + order creation + cart clearing atomically
  const result = await runWithTransactionOrFallback<{
    doc: OrderDocument;
    replay: boolean;
  }>(
    async (session) => {
      const replayCheck = await ordersCol.findOne(
        { userId, idempotencyKey: data.idempotencyKey },
        { session },
      );
      if (replayCheck) {
        return { doc: replayCheck, replay: true };
      }

      for (const entry of preparedMutations) {
        const deducted = await deductSingleItemStock(
          entry.item,
          entry.hasVariantRecord,
          now,
          session,
        );
        if (!deducted) {
          throw new ServiceError(
            "CONFLICT",
            `Stock just ran out for ${entry.item.productName} (${entry.item.selectedSize}). Your order was not placed.`,
            409,
          );
        }
      }

      let createdDoc: OrderDocument | null = null;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const candidate = buildOrderDoc(generateOrderNumber(now));
        try {
          await ordersCol.insertOne(candidate, { session });
          createdDoc = candidate;
          break;
        } catch (err) {
          if (
            err instanceof MongoServerError &&
            err.code === 11000 &&
            err.message.includes("idx_orders_order_number_unique") &&
            attempt < 3
          ) {
            continue;
          }
          throw err;
        }
      }

      if (!createdDoc) {
        throw new ServiceError(
          "INTERNAL_ERROR",
          "Failed to generate a unique order number. Please try again.",
          500,
        );
      }

      // Clear customer cart ONLY after order insertion succeeded
      if (evaluatedCoupon) {
        const redeemed = await recordCouponRedemption({
          couponIdHex: evaluatedCoupon.couponId,
          userId,
          session,
        });
        if (!redeemed) {
          throw new ServiceError(
            "BAD_REQUEST",
            "The selected coupon code is no longer valid or reached its usage limit.",
            400,
          );
        }
      }

      if (loyaltyPointsRedeemed > 0) {
        const redeemedPts = await redeemLoyaltyPointsForOrder({
          userId,
          orderNumber: createdDoc.orderNumber,
          pointsToRedeem: loyaltyPointsRedeemed,
          session,
        });
        if (!redeemedPts) {
          throw new ServiceError(
            "CONFLICT",
            "Your loyalty point balance changed. Please review checkout and try again.",
            409,
          );
        }
      }

      await cartsCol.updateOne(
        cartFilter,
        { $set: { items: [], updatedAt: now } },
        { session },
      );

      return { doc: createdDoc, replay: false };
    },
    async () => {
      // Standalone MongoDB compensating fallback
      const deductedEntries: PreparedStockMutation[] = [];
      try {
        for (const entry of preparedMutations) {
          const deducted = await deductSingleItemStock(
            entry.item,
            entry.hasVariantRecord,
            now,
          );
          if (!deducted) {
            throw new ServiceError(
              "CONFLICT",
              `Stock just ran out for ${entry.item.productName} (${entry.item.selectedSize}). Your order was not placed.`,
              409,
            );
          }
          deductedEntries.push(entry);
        }

        let createdDoc: OrderDocument | null = null;
        for (let attempt = 0; attempt < 4; attempt += 1) {
          const candidate = buildOrderDoc(generateOrderNumber(now));
          try {
            await ordersCol.insertOne(candidate);
            createdDoc = candidate;
            break;
          } catch (err) {
            if (err instanceof MongoServerError && err.code === 11000) {
              if (err.message.includes("idx_orders_user_idempotency_unique")) {
                // Concurrent duplicate submission: roll back this batch's stock deduction and return existing order
                for (const d of deductedEntries) {
                  await restoreSingleItemStock(d.item, new Date());
                }
                deductedEntries.length = 0;
                const existing = await ordersCol.findOne({
                  userId,
                  idempotencyKey: data.idempotencyKey,
                });
                if (existing) {
                  return { doc: existing, replay: true };
                }
              }
              if (
                err.message.includes("idx_orders_order_number_unique") &&
                attempt < 3
              ) {
                continue;
              }
            }
            throw err;
          }
        }

        if (!createdDoc) {
          throw new ServiceError(
            "INTERNAL_ERROR",
            "Failed to generate a unique order number.",
            500,
          );
        }

        // Clear customer's cart only after successful order creation
        if (evaluatedCoupon) {
          await recordCouponRedemption({
            couponIdHex: evaluatedCoupon.couponId,
            userId,
          });
        }

        if (loyaltyPointsRedeemed > 0) {
          const redeemedPts = await redeemLoyaltyPointsForOrder({
            userId,
            orderNumber: createdDoc.orderNumber,
            pointsToRedeem: loyaltyPointsRedeemed,
          });
          if (!redeemedPts) {
            throw new ServiceError(
              "CONFLICT",
              "Your loyalty point balance changed. Please review checkout and try again.",
              409,
            );
          }
        }

        await cartsCol.updateOne(
          cartFilter,
          { $set: { items: [], updatedAt: now } },
        );

        return { doc: createdDoc, replay: false };
      } catch (error) {
        for (const d of deductedEntries) {
          try {
            await restoreSingleItemStock(d.item, new Date());
          } catch (rollbackErr) {
            console.error("[Orders] Stock rollback error:", rollbackErr);
          }
        }
        throw error;
      }
    },
  );

  const serializedOrder = serializeCustomerOrder(result.doc);

  if (!result.replay) {
    void notifyOrderPlaced({
      order: serializedOrder,
      user,
    });

    void recordAutomatedOrderInventoryLogs({
      orderNumber: result.doc.orderNumber,
      direction: "deduct",
      reason: `Automated deduction on order placement (${result.doc.orderNumber})`,
      actorId: user.id,
      actorName: `Customer (${user.fullName})`,
      items: result.doc.items,
    });

    // Check post-deduction low/out-of-stock alerts asynchronously
    void (async () => {
      try {
        const postDocs = await productsCol
          .find(
            { _id: { $in: uniqueProductIds } },
            { projection: { _id: 1, name: 1, sku: 1, stock: 1 } },
          )
          .toArray();
        for (const p of postDocs) {
          if (p.stock <= settings.lowStockThreshold) {
            await notifyProductStockAlert({
              productIdHex: p._id.toHexString(),
              productName: p.name,
              sku: p.sku,
              stock: p.stock,
              lowStockThreshold: settings.lowStockThreshold,
              orderNumber: result.doc.orderNumber,
            });
          }
        }
      } catch {
        // Ignore background alert check errors
      }
    })();
  }

  return {
    order: serializedOrder,
    idempotentReplay: result.replay,
  };
}

/**
 * Lists paginated orders belonging strictly to `authenticatedUserId`.
 */
export async function listCustomerOrders(
  authenticatedUserId: string,
  rawQuery: unknown = {},
): Promise<{
  orders: SerializedCustomerOrder[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const userId = parseUserObjectId(authenticatedUserId);
  const query = parsePayload(customerOrdersQuerySchema, rawQuery);
  await assertOrdersDbReady();

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const filter: Filter<OrderDocument> = { userId };

  const [total, docs] = await Promise.all([
    ordersCol.countDocuments(filter),
    ordersCol
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
  ]);

  return {
    orders: docs.map(serializeCustomerOrder),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

/**
 * Safe Server Component helper returning `[]` when MongoDB is not configured.
 */
export async function listCustomerOrdersSafe(
  authenticatedUserId: string,
  limit = 20,
): Promise<SerializedCustomerOrder[]> {
  if (!isMongoConfigured()) return [];
  try {
    const res = await listCustomerOrders(authenticatedUserId, {
      page: 1,
      limit,
    });
    return res.orders;
  } catch (error) {
    console.error("[Orders] Failed to load customer orders:", error);
    return [];
  }
}

/**
 * Retrieves a single order strictly owned by `authenticatedUserId`.
 */
export async function getCustomerOrderByNumber(
  authenticatedUserId: string,
  rawOrderNumber: string,
): Promise<SerializedCustomerOrder> {
  const userId = parseUserObjectId(authenticatedUserId);
  const orderNumber = parseOrderNumber(rawOrderNumber);
  await assertOrdersDbReady();

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const doc = await ordersCol.findOne({ orderNumber, userId });

  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  return serializeCustomerOrder(doc);
}

async function cancelAndRestoreOrderInternal(params: {
  orderNumber: string;
  ownerUserId?: ObjectId;
  allowedCurrentStatuses: readonly OrderStatus[];
  actorRole: "customer" | "admin";
  actorId: string;
  actorName: string;
  reason: string | null;
}): Promise<OrderDocument> {
  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const now = new Date();
  const historyNote = params.reason
    ? `Order cancelled (${params.actorRole}): ${params.reason}`
    : `Order cancelled by ${params.actorRole}`;

  return runWithTransactionOrFallback<OrderDocument>(
    async (session) => {
      const updated = await ordersCol.findOneAndUpdate(
        {
          orderNumber: params.orderNumber,
          ...(params.ownerUserId ? { userId: params.ownerUserId } : {}),
          orderStatus: { $in: [...params.allowedCurrentStatuses] },
          "cancellation.stockRestored": { $ne: true },
        },
        {
          $set: {
            orderStatus: "CANCELLED",
            cancellation: {
              cancelledAt: now,
              cancelledByRole: params.actorRole,
              cancelledById: params.actorId,
              reason: params.reason,
              stockRestored: true,
            },
            updatedAt: now,
          },
          $push: {
            statusHistory: {
              status: "CANCELLED",
              timestamp: now,
              updatedByRole: params.actorRole,
              updatedById: params.actorId,
              updatedByName: params.actorName,
              note: historyNote,
            },
          },
        },
        { returnDocument: "after", session },
      );

      if (!updated) {
        throw new ServiceError(
          "CONFLICT",
          "This order can no longer be cancelled or has already been cancelled.",
          409,
        );
      }

      if (updated.inventoryDeducted) {
        for (const item of updated.items) {
          await restoreSingleItemStock(item, now, session);
        }
      }

      if (updated.loyaltyPointsRedeemed && updated.loyaltyPointsRedeemed > 0) {
        await reverseRedeemedLoyaltyPoints({
          userId: updated.userId,
          orderNumber: updated.orderNumber,
          pointsRedeemed: updated.loyaltyPointsRedeemed,
          session,
        });
      }

      return updated;
    },
    async () => {
      const updated = await ordersCol.findOneAndUpdate(
        {
          orderNumber: params.orderNumber,
          ...(params.ownerUserId ? { userId: params.ownerUserId } : {}),
          orderStatus: { $in: [...params.allowedCurrentStatuses] },
          "cancellation.stockRestored": { $ne: true },
        },
        {
          $set: {
            orderStatus: "CANCELLED",
            cancellation: {
              cancelledAt: now,
              cancelledByRole: params.actorRole,
              cancelledById: params.actorId,
              reason: params.reason,
              stockRestored: true,
            },
            updatedAt: now,
          },
          $push: {
            statusHistory: {
              status: "CANCELLED",
              timestamp: now,
              updatedByRole: params.actorRole,
              updatedById: params.actorId,
              updatedByName: params.actorName,
              note: historyNote,
            },
          },
        },
        { returnDocument: "after" },
      );

      if (!updated) {
        throw new ServiceError(
          "CONFLICT",
          "This order can no longer be cancelled or has already been cancelled.",
          409,
        );
      }

      if (updated.inventoryDeducted) {
        for (const item of updated.items) {
          await restoreSingleItemStock(item, now);
        }
      }

      if (updated.loyaltyPointsRedeemed && updated.loyaltyPointsRedeemed > 0) {
        await reverseRedeemedLoyaltyPoints({
          userId: updated.userId,
          orderNumber: updated.orderNumber,
          pointsRedeemed: updated.loyaltyPointsRedeemed,
        });
      }

      return updated;
    },
  );
}

/**
 * Cancels an eligible customer-owned order (`PLACED`, `CONFIRMED`, `PROCESSING`,
 * or `PACKED`) and restores inventory exactly once.
 */
export async function cancelCustomerOrder(
  user: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown,
): Promise<SerializedCustomerOrder> {
  const userId = parseUserObjectId(user.id);
  const orderNumber = parseOrderNumber(rawOrderNumber);
  const data = parsePayload(cancelOrderSchema, rawInput ?? {});
  await assertOrdersDbReady();

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({ orderNumber, userId });

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  if (existing.orderStatus === "CANCELLED") {
    throw new ServiceError(
      "BAD_REQUEST",
      "This order has already been cancelled.",
      400,
    );
  }

  if (!canCustomerCancelOrder(existing.orderStatus)) {
    throw new ServiceError(
      "BAD_REQUEST",
      `Orders marked "${ORDER_STATUS_LABELS[existing.orderStatus]}" have already left our fulfillment center and cannot be cancelled online.`,
      400,
    );
  }

  const cancelledDoc = await cancelAndRestoreOrderInternal({
    orderNumber,
    ownerUserId: userId,
    allowedCurrentStatuses: CUSTOMER_CANCELLABLE_STATUSES,
    actorRole: "customer",
    actorId: user.id,
    actorName: user.fullName,
    reason: data.reason,
  });

  void notifyOrderCancelled({
    order: serializeAdminOrder(cancelledDoc),
    cancelledByRole: "customer",
    actorName: user.fullName,
    reason: data.reason,
  });

  if (cancelledDoc.inventoryDeducted) {
    void recordAutomatedOrderInventoryLogs({
      orderNumber: cancelledDoc.orderNumber,
      direction: "restore",
      reason: `Automated stock restore on customer cancellation (${cancelledDoc.orderNumber})`,
      actorId: user.id,
      actorName: `Customer (${user.fullName})`,
      items: cancelledDoc.items,
    });
  }

  return serializeCustomerOrder(cancelledDoc);
}

/* ============================================================================
 * ADMIN ORDER MANAGEMENT OPERATIONS
 * ========================================================================== */

export interface AdminOrderMetrics {
  totalOrders: number;
  activeOrders: number;
  pendingCodOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
}

export interface AdminOrderListResult {
  orders: SerializedAdminOrder[];
  metrics: AdminOrderMetrics;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listAdminOrders(
  rawQuery: unknown = {},
  adminUser?: PublicUser,
): Promise<AdminOrderListResult> {
  const query = parsePayload(adminOrdersQuerySchema, rawQuery);
  await assertOrdersDbReady();

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const filter: Filter<OrderDocument> = {
    $and: [storeFilter],
  };

  if (query.orderStatus) {
    filter.orderStatus = query.orderStatus;
  }

  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }

  if (query.shippingFilter === "NEEDS_SHIPMENT") {
    filter.orderStatus = { $in: ["PLACED", "CONFIRMED", "PROCESSING", "PACKED"] };
    filter["shippingInfo.trackingNumber"] = null;
  } else if (query.shippingFilter === "HAS_TRACKING") {
    filter["shippingInfo.trackingNumber"] = { $nin: [null, ""] };
  } else if (query.shippingFilter === "DELAYED") {
    const now = new Date();
    const staleCutoff = new Date(now.getTime() - 48 * 3600 * 1000);
    filter.$and = [
      ...(filter.$and ?? []),
      {
        $or: [
          {
            orderStatus: { $nin: ["DELIVERED", "CANCELLED"] },
            "shippingInfo.estimatedDeliveryDate": { $lt: now },
          },
          {
            orderStatus: { $in: ["PLACED", "CONFIRMED", "PROCESSING", "PACKED"] },
            createdAt: { $lt: staleCutoff },
          },
        ],
      },
    ];
  } else if (query.shippingFilter === "SHIPROCKET") {
    filter["shippingInfo.provider"] = "shiprocket";
  } else if (query.shippingFilter === "MANUAL") {
    filter.$and = [
      ...(filter.$and ?? []),
      {
        $or: [
          { "shippingInfo.provider": "manual" },
          { "shippingInfo.provider": { $exists: false } },
        ],
      },
    ];
  }

  if (query.dateFrom || query.dateTo) {
    const createdAtFilter: Record<string, Date> = {};
    if (query.dateFrom && !Number.isNaN(Date.parse(query.dateFrom))) {
      createdAtFilter.$gte = new Date(query.dateFrom);
    }
    if (query.dateTo && !Number.isNaN(Date.parse(query.dateTo))) {
      const end = new Date(query.dateTo);
      end.setUTCHours(23, 59, 59, 999);
      createdAtFilter.$lte = end;
    }
    if (Object.keys(createdAtFilter).length > 0) {
      filter.createdAt = createdAtFilter;
    }
  }

  const sortOption: Record<string, 1 | -1> =
    query.sort === "oldest"
      ? { createdAt: 1 }
      : query.sort === "total-desc"
        ? { totalAmount: -1, createdAt: -1 }
        : query.sort === "total-asc"
          ? { totalAmount: 1, createdAt: -1 }
          : { createdAt: -1 };

  if (query.search && query.search.length > 0) {
    const safeRegex = new RegExp(escapeRegex(query.search), "i");
    filter.$and = [
      ...(filter.$and ?? []),
      {
        $or: [
          { orderNumber: safeRegex },
          { "customerSnapshot.fullName": safeRegex },
          { "customerSnapshot.email": safeRegex },
          { "customerSnapshot.phone": safeRegex },
          { "shippingAddressSnapshot.fullName": safeRegex },
          { "shippingAddressSnapshot.phoneNumber": safeRegex },
          { "shippingAddressSnapshot.pincode": safeRegex },
        ],
      },
    ];
  }

  const [
    filteredTotal,
    docs,
    totalOrders,
    activeOrders,
    pendingCodOrders,
    deliveredOrders,
    cancelledOrders,
  ] = await Promise.all([
    ordersCol.countDocuments(filter),
    ordersCol
      .find(filter)
      .sort(sortOption)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    ordersCol.countDocuments(storeFilter),
    ordersCol.countDocuments({
      $and: [
        storeFilter,
        {
          orderStatus: {
            $in: [
              "PLACED",
              "CONFIRMED",
              "PROCESSING",
              "PACKED",
              "SHIPPED",
              "OUT_FOR_DELIVERY",
            ],
          },
        },
      ],
    }),
    ordersCol.countDocuments({
      $and: [
        storeFilter,
        {
          paymentStatus: "PENDING",
          orderStatus: { $ne: "CANCELLED" },
        },
      ],
    }),
    ordersCol.countDocuments({
      $and: [storeFilter, { orderStatus: "DELIVERED" }],
    }),
    ordersCol.countDocuments({
      $and: [storeFilter, { orderStatus: "CANCELLED" }],
    }),
  ]);

  return {
    orders: docs.map(serializeAdminOrder),
    metrics: {
      totalOrders,
      activeOrders,
      pendingCodOrders,
      deliveredOrders,
      cancelledOrders,
    },
    pagination: {
      page: query.page,
      limit: query.limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / query.limit)),
    },
  };
}

export async function getAdminOrderByNumber(
  rawOrderNumber: string,
  adminUser?: PublicUser,
): Promise<SerializedAdminOrder> {
  const orderNumber = parseOrderNumber(rawOrderNumber);
  await assertOrdersDbReady();

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const doc = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber }],
  } as Filter<OrderDocument>);

  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  return serializeAdminOrder(doc);
}

/**
 * Updates order status (enforcing allowed lifecycle transitions) and/or appends
 * an internal admin note. Restores inventory safely once if cancelled by admin.
 */
export async function adminUpdateOrderStatus(
  adminUser: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown,
): Promise<SerializedAdminOrder> {
  const orderNumber = parseOrderNumber(rawOrderNumber);
  const data = parsePayload(adminUpdateOrderStatusSchema, rawInput);
  await assertOrdersDbReady();

  const store = await resolveAdminStoreScope(adminUser);
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber }],
  } as Filter<OrderDocument>);

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const now = new Date();
  const nextStatus = data.orderStatus;

  // Validate transition if a status change was requested
  if (nextStatus && nextStatus !== existing.orderStatus) {
    if (!isAllowedOrderStatusTransition(existing.orderStatus, nextStatus)) {
      const allowed = ALLOWED_ORDER_STATUS_TRANSITIONS[existing.orderStatus];
      throw new ServiceError(
        "BAD_REQUEST",
        allowed.length > 0
          ? `Cannot transition order from ${existing.orderStatus} to ${nextStatus}. Allowed next statuses: ${allowed.join(", ")}.`
          : `Order is already ${existing.orderStatus} and cannot change status.`,
        400,
      );
    }

    if (nextStatus === "CANCELLED") {
      const cancelledDoc = await cancelAndRestoreOrderInternal({
        orderNumber,
        allowedCurrentStatuses: [existing.orderStatus],
        actorRole: "admin",
        actorId: adminUser.id,
        actorName: adminUser.fullName,
        reason: data.note,
      });

      if (cancelledDoc.inventoryDeducted) {
        void recordAutomatedOrderInventoryLogs({
          orderNumber: cancelledDoc.orderNumber,
          direction: "restore",
          reason: `Automated stock restore on admin cancellation (${cancelledDoc.orderNumber})`,
          actorId: adminUser.id,
          actorName: adminUser.fullName,
          items: cancelledDoc.items,
        });
      }

      if (data.internalNote) {
        const withNote = await ordersCol.findOneAndUpdate(
          { _id: cancelledDoc._id },
          {
            $push: {
              internalNotes: {
                id: new ObjectId().toHexString(),
                note: data.internalNote,
                authorId: adminUser.id,
                authorName: adminUser.fullName,
                createdAt: now,
              },
            },
            $set: { updatedAt: now },
          },
          { returnDocument: "after" },
        );
        const finalCancelled = serializeAdminOrder(withNote ?? cancelledDoc);
        void notifyOrderCancelled({
          order: finalCancelled,
          cancelledByRole: "admin",
          actorName: adminUser.fullName,
          reason: data.note,
        });
        return finalCancelled;
      }

      const finalCancelled = serializeAdminOrder(cancelledDoc);
      void notifyOrderCancelled({
        order: finalCancelled,
        cancelledByRole: "admin",
        actorName: adminUser.fullName,
        reason: data.note,
      });
      return finalCancelled;
    }
  }

  const setFields: Record<string, unknown> = {
    updatedAt: now,
  };
  const pushFields: Record<string, unknown> = {};

  if (nextStatus && nextStatus !== existing.orderStatus) {
    setFields.orderStatus = nextStatus;

    if (nextStatus === "SHIPPED" && !existing.shippingInfo.shippedAt) {
      setFields["shippingInfo.shippedAt"] = now;
    }
    if (nextStatus === "DELIVERED" && !existing.shippingInfo.deliveredAt) {
      setFields["shippingInfo.deliveredAt"] = now;
    }

    pushFields.statusHistory = {
      status: nextStatus,
      timestamp: now,
      updatedByRole: "admin",
      updatedById: adminUser.id,
      updatedByName: adminUser.fullName,
      note: data.note ?? `Order status updated to ${ORDER_STATUS_LABELS[nextStatus]}`,
    };
  }

  if (data.internalNote) {
    pushFields.internalNotes = {
      id: new ObjectId().toHexString(),
      note: data.internalNote,
      authorId: adminUser.id,
      authorName: adminUser.fullName,
      createdAt: now,
    };
  }

  const updateDoc: Record<string, unknown> = { $set: setFields };
  if (Object.keys(pushFields).length > 0) {
    updateDoc.$push = pushFields;
  }

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    updateDoc,
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const serialized = serializeAdminOrder(updated);

  if (nextStatus && nextStatus !== existing.orderStatus) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "ORDER_STATUS_UPDATED",
      resourceType: "order",
      resourceId: updated.orderNumber,
      summary: `Updated order ${updated.orderNumber} from ${existing.orderStatus} to ${nextStatus}`,
      metadata: {
        previousStatus: existing.orderStatus,
        nextStatus,
      },
    });

    void notifyOrderStatusChanged({
      order: serialized,
      previousStatus: existing.orderStatus,
      newStatus: nextStatus,
      note: data.note,
      updatedByName: adminUser.fullName,
    });

    if (nextStatus === "DELIVERED") {
      void awardLoyaltyPointsForDeliveredOrder({
        userId: updated.userId,
        orderNumber: updated.orderNumber,
        eligibleAmountInr: Math.max(0, updated.totalAmount - updated.shippingCharge),
      });
    }
  }

  return serialized;
}

/**
 * Updates courier and tracking metadata for an order.
 */
export async function adminUpdateOrderShipping(
  adminUser: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown,
): Promise<SerializedAdminOrder> {
  const orderNumber = parseOrderNumber(rawOrderNumber);
  const data = parsePayload(adminUpdateShippingSchema, rawInput);
  await assertOrdersDbReady();

  const store = await resolveAdminStoreScope(adminUser);
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber }],
  } as Filter<OrderDocument>);

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const now = new Date();
  const parsedEstDate = data.estimatedDeliveryDate
    ? new Date(data.estimatedDeliveryDate)
    : null;

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    {
      $set: {
        "shippingInfo.courierName": data.courierName,
        "shippingInfo.trackingNumber": data.trackingNumber,
        "shippingInfo.trackingUrl": data.trackingUrl,
        "shippingInfo.estimatedDeliveryDate": parsedEstDate,
        updatedAt: now,
      },
      $push: {
        internalNotes: {
          id: new ObjectId().toHexString(),
          note: `Shipping details updated${data.courierName ? ` (${data.courierName}${data.trackingNumber ? ` · #${data.trackingNumber}` : ""})` : ""}.`,
          authorId: adminUser.id,
          authorName: adminUser.fullName,
          createdAt: now,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const serialized = serializeAdminOrder(updated);

  await recordAuditLog({
    storeId: store._id,
    storeName: store.name,
    actor: adminUser,
    action: "ORDER_SHIPPING_UPDATED",
    resourceType: "order",
    resourceId: serialized.orderNumber,
    summary: `Updated courier details for ${serialized.orderNumber}${data.courierName ? ` (${data.courierName})` : ""}`,
    metadata: {
      courierName: data.courierName,
      trackingNumber: data.trackingNumber,
    },
  });

  if (
    serialized.orderStatus !== "CANCELLED" &&
    serialized.orderStatus !== "DELIVERED"
  ) {
    void notifyOrderShippingUpdated({ order: serialized });
  }

  return serialized;
}

/**
 * Updates Cash on Delivery payment status (e.g., marking COD `PAID` once
 * collected upon delivery).
 */
export async function adminUpdateOrderPayment(
  adminUser: PublicUser,
  rawOrderNumber: string,
  rawInput: unknown,
): Promise<SerializedAdminOrder> {
  const orderNumber = parseOrderNumber(rawOrderNumber);
  const data = parsePayload(adminUpdatePaymentSchema, rawInput);
  await assertOrdersDbReady();

  const store = await resolveAdminStoreScope(adminUser);
  const storeFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
  const existing = await ordersCol.findOne({
    $and: [storeFilter, { orderNumber }],
  } as Filter<OrderDocument>);

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  if (existing.orderStatus === "CANCELLED" && data.paymentStatus === "PAID") {
    throw new ServiceError(
      "BAD_REQUEST",
      "Cannot mark payment as collected on a cancelled order.",
      400,
    );
  }

  const now = new Date();
  const collectedAt =
    data.paymentStatus === "PAID"
      ? (existing.paymentCollectedAt ?? now)
      : null;

  const noteText = data.note
    ? `Payment status set to ${data.paymentStatus}: ${data.note}`
    : `Payment status set to ${data.paymentStatus}`;

  const updated = await ordersCol.findOneAndUpdate(
    { _id: existing._id },
    {
      $set: {
        paymentStatus: data.paymentStatus,
        paymentCollectedAt: collectedAt,
        paymentUpdatedBy: adminUser.id,
        updatedAt: now,
      },
      $push: {
        internalNotes: {
          id: new ObjectId().toHexString(),
          note: noteText,
          authorId: adminUser.id,
          authorName: adminUser.fullName,
          createdAt: now,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Order not found.", 404);
  }

  const serialized = serializeAdminOrder(updated);

  if (
    serialized.orderStatus !== "CANCELLED" &&
    serialized.orderStatus !== "DELIVERED"
  ) {
    void notifyOrderShippingUpdated({ order: serialized });
  }

  return serialized;
}
