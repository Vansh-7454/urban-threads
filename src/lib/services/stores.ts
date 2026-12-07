import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured, isShiprocketConfigured } from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import { ensurePhase14Indexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import {
  evaluateStoreReadinessChecks,
  isPlanLimitExceeded,
  mergePlanLimits,
} from "@/lib/saas/readiness";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { superAdminStoreUpdateSchema, updateSaasPlanSchema } from "@/lib/validators/saas";
import type { PublicUser } from "@/types/auth";
import type { StoreSettingsDocument } from "@/types/admin";
import type { CategoryDocument, ProductDocument } from "@/types/catalog";
import type { OrderDocument } from "@/types/order";
import type { UserDocument } from "@/types/auth";
import {
  SAAS_PLAN_CODES,
  serializeSaasPlan,
  serializeStore,
  type SaasPlanCode,
  type SaasPlanDocument,
  type SaasPlanLimits,
  type SerializedSaasPlan,
  type SerializedStore,
  type StoreDocument,
  type StoreReadinessReport,
  type StoreUsageReport,
} from "@/types/saas";

export const PRIMARY_STORE_SLUG = "urban-threads";

const DEFAULT_PLANS: Array<{
  code: SaasPlanCode;
  name: string;
  description: string;
  monthlyPriceInr: number;
  limits: SaasPlanLimits;
}> = [
  {
    code: "STARTER",
    name: "Boutique Starter",
    description: "Ideal for emerging labels launching a curated catalogue.",
    monthlyPriceInr: 2999,
    limits: {
      maxProducts: 50,
      maxCategories: 20,
      maxMonthlyOrders: 500,
      maxAdminUsers: 3,
      customBrandingEnabled: true,
      customShippingProviderEnabled: false,
      auditLogRetentionDays: 30,
    },
  },
  {
    code: "GROWTH",
    name: "Studio Growth",
    description: "Expanded catalogue, analytics, and multi-channel courier readiness.",
    monthlyPriceInr: 7999,
    limits: {
      maxProducts: 500,
      maxCategories: 80,
      maxMonthlyOrders: 5000,
      maxAdminUsers: 10,
      customBrandingEnabled: true,
      customShippingProviderEnabled: true,
      auditLogRetentionDays: 180,
    },
  },
  {
    code: "ENTERPRISE",
    name: "Flagship Atelier",
    description: "High-volume stores with unlimited catalog, orders, and full audit retention.",
    monthlyPriceInr: 19999,
    limits: {
      maxProducts: 0,
      maxCategories: 0,
      maxMonthlyOrders: 0,
      maxAdminUsers: 50,
      customBrandingEnabled: true,
      customShippingProviderEnabled: true,
      auditLogRetentionDays: 365,
    },
  },
];

export function buildStoreScopedFilter<T extends { storeId?: ObjectId | null }>(
  storeId: ObjectId,
  isPrimary: boolean,
): Filter<T> {
  if (isPrimary) {
    return {
      $or: [
        { storeId },
        { storeId: { $exists: false } },
        { storeId: null },
      ],
    } as Filter<T>;
  }
  return { storeId } as Filter<T>;
}

/**
 * Ensures the 3 canonical SaaS plans exist in `saasPlans` without overwriting
 * customized platform limits.
 */
export async function ensureDefaultSaasPlans(): Promise<SaasPlanDocument[]> {
  if (!isMongoConfigured()) return [];
  await ensurePhase14Indexes();
  const plansCol = await getCollection<SaasPlanDocument>(COLLECTIONS.SAAS_PLANS);
  const existing = await plansCol.find({}).toArray();
  const existingCodes = new Set(existing.map((p) => p.code));
  const now = new Date();

  const missing = DEFAULT_PLANS.filter((p) => !existingCodes.has(p.code));
  if (missing.length > 0) {
    await plansCol.insertMany(
      missing.map((p) => ({
        _id: new ObjectId(),
        code: p.code,
        name: p.name,
        description: p.description,
        monthlyPriceInr: p.monthlyPriceInr,
        isActive: true,
        limits: p.limits,
        updatedBy: "system",
        createdAt: now,
        updatedAt: now,
      })),
    );
  }

  const all = await plansCol.find({}).toArray();
  return all.sort(
    (a, b) =>
      SAAS_PLAN_CODES.indexOf(a.code) - SAAS_PLAN_CODES.indexOf(b.code),
  );
}

export async function listSaasPlans(): Promise<SerializedSaasPlan[]> {
  const docs = await ensureDefaultSaasPlans();
  return docs.map(serializeSaasPlan);
}

export async function updateSaasPlan(
  superAdmin: PublicUser,
  codeRaw: string,
  rawInput: unknown,
): Promise<SerializedSaasPlan> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is required.", 503);
  }

  const code = codeRaw.trim().toUpperCase() as SaasPlanCode;
  if (!SAAS_PLAN_CODES.includes(code)) {
    throw new ServiceError("BAD_REQUEST", "Invalid SaaS plan code.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = updateSaasPlanSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid plan configuration.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensureDefaultSaasPlans();
  const col = await getCollection<SaasPlanDocument>(COLLECTIONS.SAAS_PLANS);
  const existing = await col.findOne({ code });
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Plan not found.", 404);
  }

  const updateFields: Partial<SaasPlanDocument> = {
    updatedBy: superAdmin.email,
    updatedAt: new Date(),
  };
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.description !== undefined) {
    updateFields.description = parsed.data.description;
  }
  if (parsed.data.monthlyPriceInr !== undefined) {
    updateFields.monthlyPriceInr = parsed.data.monthlyPriceInr;
  }
  if (parsed.data.isActive !== undefined) {
    updateFields.isActive = parsed.data.isActive;
  }
  if (parsed.data.limits !== undefined) {
    updateFields.limits = parsed.data.limits;
  }

  const updated = await col.findOneAndUpdate(
    { code },
    { $set: updateFields },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Plan not found.", 404);
  }

  await recordAuditLog({
    storeId: null,
    storeName: "Platform",
    actor: superAdmin,
    action: "PLAN_UPDATED",
    resourceType: "saasPlan",
    resourceId: code,
    summary: `Updated ${code} plan limits and metadata`,
    metadata: { code, updateFields },
  });

  return serializeSaasPlan(updated);
}

declare global {
  var __utPrimaryStoreCache:
    | { store: StoreDocument; expiresAt: number }
    | undefined;
}

const PRIMARY_STORE_CACHE_TTL_MS = 60 * 1000; // 60 seconds

/**
 * Ensures the canonical primary URBAN THREADS flagship store exists in `stores`
 * without altering any existing products, categories, users, or orders.
 */
export async function ensurePrimaryStore(): Promise<StoreDocument> {
  const cached = globalThis.__utPrimaryStoreCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.store;
  }

  await ensurePhase14Indexes();
  await ensureDefaultSaasPlans();
  const storesCol = await getCollection<StoreDocument>(COLLECTIONS.STORES);

  const existing = await storesCol.findOne({
    $or: [{ isPrimary: true }, { slug: PRIMARY_STORE_SLUG }],
  });
  if (existing) {
    globalThis.__utPrimaryStoreCache = {
      store: existing,
      expiresAt: Date.now() + PRIMARY_STORE_CACHE_TTL_MS,
    };
    return existing;
  }
  if (existing) return existing;

  const now = new Date();
  const doc: StoreDocument = {
    _id: new ObjectId(),
    name: SITE_CONFIG.name,
    slug: PRIMARY_STORE_SLUG,
    tagline: SITE_CONFIG.tagline,
    isPrimary: true,
    status: "ACTIVE",
    launchStatus: "LIVE",
    ownerUserId: null,
    ownerEmail: "admin@urbanthreads.in",
    ownerName: "Studio Administration",
    planCode: "ENTERPRISE",
    subscriptionStatus: "MANUAL_ENTERPRISE",
    featureLimitsOverride: null,
    branding: {
      primaryColor: "#4F234B",
      accentColor: "#B8734B",
      logoUrl: "/images/banners/hero-showroom-rack.jpg",
      heroTitle: "Quiet Luxury, Woven for India",
      heroSubtitle: SITE_CONFIG.tagline,
    },
    policies: {
      returnPolicy:
        "Unworn garments with original tags may be returned or exchanged within 7 days of delivery.",
      shippingPolicy:
        "Orders dispatch within 24–48 business hours across metro and pan-India pin codes.",
      privacyPolicy:
        "Customer contact and shipping details are used exclusively for order fulfillment and requested notifications.",
      termsPolicy:
        "Standard URBAN THREADS retail terms and Cash-on-Delivery verification guidelines apply.",
    },
    launchSubmittedAt: now,
    launchApprovedAt: now,
    launchApprovedBy: "system",
    launchReviewNotes: "Flagship storefront",
    suspendedAt: null,
    suspendedReason: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await storesCol.insertOne(doc);
    return doc;
  } catch {
    const fallback = await storesCol.findOne({
      $or: [{ isPrimary: true }, { slug: PRIMARY_STORE_SLUG }],
    });
    if (fallback) return fallback;
    throw new ServiceError("INTERNAL_ERROR", "Unable to initialize primary store.", 500);
  }
}

export async function getStoreBySlug(slug: string): Promise<StoreDocument | null> {
  if (!isMongoConfigured()) return null;
  const primary = await ensurePrimaryStore();
  const normalized = slug.trim().toLowerCase();
  if (normalized === primary.slug) return primary;
  const col = await getCollection<StoreDocument>(COLLECTIONS.STORES);
  return col.findOne({ slug: normalized });
}

export async function getStoreById(storeId: ObjectId): Promise<StoreDocument | null> {
  if (!isMongoConfigured()) return null;
  await ensurePhase14Indexes();
  const col = await getCollection<StoreDocument>(COLLECTIONS.STORES);
  return col.findOne({ _id: storeId });
}

/**
 * Resolves the store scope authorized for the authenticated admin or super_admin.
 * Store owners (`admin`) are strictly bound to their assigned `storeId` and
 * can NEVER switch or spoof another tenant via query or request headers.
 */
export async function resolveAdminStoreScope(
  user: PublicUser,
  explicitStoreId?: string | null,
): Promise<StoreDocument> {
  const primary = await ensurePrimaryStore();

  if (user.role === "admin") {
    if (!user.storeId) {
      return primary;
    }
    if (!ObjectId.isValid(user.storeId)) {
      throw new ServiceError("FORBIDDEN", "Invalid store assignment.", 403);
    }
    const assigned = await getStoreById(new ObjectId(user.storeId));
    if (!assigned) {
      throw new ServiceError("FORBIDDEN", "Assigned store no longer exists.", 403);
    }
    return assigned;
  }

  if (user.role === "super_admin") {
    if (explicitStoreId && ObjectId.isValid(explicitStoreId)) {
      const target = await getStoreById(new ObjectId(explicitStoreId));
      if (!target) {
        throw new ServiceError("NOT_FOUND", "Target store not found.", 404);
      }
      return target;
    }
    return primary;
  }

  throw new ServiceError("FORBIDDEN", "Admin access required.", 403);
}

/**
 * Resolves the effective public store scope from an optional store slug or store ID.
 */
export async function resolvePublicStoreScope(
  storeSlugOrId?: string | null,
): Promise<StoreDocument> {
  const primary = await ensurePrimaryStore();
  const raw = storeSlugOrId?.trim();
  if (!raw || raw.toLowerCase() === primary.slug) {
    return primary;
  }

  if (ObjectId.isValid(raw)) {
    const byId = await getStoreById(new ObjectId(raw));
    if (byId) return byId;
  }

  const bySlug = await getStoreBySlug(raw);
  if (!bySlug) {
    throw new ServiceError("NOT_FOUND", "Storefront not found.", 404);
  }
  return bySlug;
}

export async function getEffectivePlanLimits(
  store: StoreDocument,
): Promise<SaasPlanLimits> {
  const plans = await ensureDefaultSaasPlans();
  const plan = plans.find((p) => p.code === store.planCode) ?? plans[0]!;
  return mergePlanLimits(plan.limits, store.featureLimitsOverride);
}

export async function getStoreUsageReport(
  store: StoreDocument,
): Promise<StoreUsageReport> {
  const [productsCol, categoriesCol, ordersCol, usersCol, limits] =
    await Promise.all([
      getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
      getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
      getCollection<OrderDocument>(COLLECTIONS.ORDERS),
      getCollection<UserDocument>(COLLECTIONS.USERS),
      getEffectivePlanLimits(store),
    ]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [productsCount, categoriesCount, monthlyOrdersCount, adminUsersCount] =
    await Promise.all([
      productsCol.countDocuments(
        buildStoreScopedFilter<ProductDocument>(store._id, store.isPrimary),
      ),
      categoriesCol.countDocuments(
        buildStoreScopedFilter<CategoryDocument>(store._id, store.isPrimary),
      ),
      ordersCol.countDocuments({
        ...buildStoreScopedFilter<OrderDocument>(store._id, store.isPrimary),
        createdAt: { $gte: monthStart },
      }),
      store.isPrimary
        ? usersCol.countDocuments({
            role: "admin",
            $or: [
              { storeId: store._id },
              { storeId: { $exists: false } },
              { storeId: null },
            ],
            isActive: true,
          })
        : usersCol.countDocuments({
            role: "admin",
            storeId: store._id,
            isActive: true,
          }),
    ]);

  return {
    productsCount,
    categoriesCount,
    monthlyOrdersCount,
    adminUsersCount,
    limits,
  };
}

export async function enforceStorePlanLimit(
  store: StoreDocument,
  resource: "products" | "categories" | "orders",
): Promise<void> {
  if (!isMongoConfigured()) return;
  const usage = await getStoreUsageReport(store);

  if (
    resource === "products" &&
    isPlanLimitExceeded(usage.productsCount, usage.limits.maxProducts)
  ) {
    throw new ServiceError(
      "FORBIDDEN",
      `Plan limit reached: your ${store.planCode} plan allows up to ${usage.limits.maxProducts} products.`,
      403,
    );
  }
  if (
    resource === "categories" &&
    isPlanLimitExceeded(usage.categoriesCount, usage.limits.maxCategories)
  ) {
    throw new ServiceError(
      "FORBIDDEN",
      `Plan limit reached: your ${store.planCode} plan allows up to ${usage.limits.maxCategories} categories.`,
      403,
    );
  }
  if (
    resource === "orders" &&
    isPlanLimitExceeded(usage.monthlyOrdersCount, usage.limits.maxMonthlyOrders)
  ) {
    throw new ServiceError(
      "FORBIDDEN",
      `Monthly order capacity reached for store ${store.name}. Upgrade plan to accept additional orders.`,
      403,
    );
  }
}

export async function evaluateStoreLaunchReadiness(
  store: StoreDocument,
): Promise<StoreReadinessReport> {
  const [settingsCol, productsCol, categoriesCol, usersCol] = await Promise.all([
    getCollection<StoreSettingsDocument>(COLLECTIONS.STORE_SETTINGS),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
    getCollection<UserDocument>(COLLECTIONS.USERS),
  ]);

  const settingsKey = store.isPrimary ? "global" : `store:${store._id.toHexString()}`;
  const settingsDoc = await settingsCol.findOne({ key: settingsKey });

  const [activeProductCount, activeCategoryCount, activeAdminCount] =
    await Promise.all([
      productsCol.countDocuments({
        ...buildStoreScopedFilter<ProductDocument>(store._id, store.isPrimary),
        isActive: true,
      }),
      categoriesCol.countDocuments({
        ...buildStoreScopedFilter<CategoryDocument>(store._id, store.isPrimary),
        isActive: true,
      }),
      store.isPrimary
        ? usersCol.countDocuments({
            role: { $in: ["admin", "super_admin"] },
            isActive: true,
          })
        : usersCol.countDocuments({
            role: "admin",
            storeId: store._id,
            isActive: true,
          }),
    ]);

  const logoUrl = settingsDoc?.logoUrl ?? store.branding.logoUrl ?? "";
  const storeName = settingsDoc?.storeName ?? store.name;
  const tagline = settingsDoc?.tagline ?? store.tagline;
  const primaryColor = settingsDoc?.primaryColor ?? store.branding.primaryColor;
  const contactEmail =
    settingsDoc?.contactEmail ?? (store.isPrimary ? "care@urbanthreads.in" : store.ownerEmail ?? "");
  const contactPhone =
    settingsDoc?.contactPhone ?? (store.isPrimary ? "+91 22 4890 2100" : "");
  const storeAddress =
    settingsDoc?.storeAddress ??
    (store.isPrimary
      ? "Studio 4, Kala Ghoda Design Precinct, Fort, Mumbai, Maharashtra – 400001"
      : "");

  return evaluateStoreReadinessChecks({
    storeName,
    tagline,
    logoUrl,
    primaryColor,
    contactEmail,
    contactPhone,
    storeAddress,
    shippingCharge:
      settingsDoc?.shippingCharge ?? SITE_CONFIG.shipping.standardShippingFeeInr,
    freeShippingThreshold:
      settingsDoc?.freeShippingThreshold ??
      SITE_CONFIG.shipping.freeShippingThresholdInr,
    shiprocketConfigured: isShiprocketConfigured(),
    returnPolicy: settingsDoc?.returnPolicy ?? store.policies.returnPolicy,
    shippingPolicy: settingsDoc?.shippingPolicy ?? store.policies.shippingPolicy,
    privacyPolicy: settingsDoc?.privacyPolicy ?? store.policies.privacyPolicy,
    activeProductCount,
    activeCategoryCount,
    activeAdminCount,
  });
}

export async function submitStoreForLaunchReview(
  adminUser: PublicUser,
): Promise<{ store: SerializedStore; readiness: StoreReadinessReport }> {
  const store = await resolveAdminStoreScope(adminUser);
  const readiness = await evaluateStoreLaunchReadiness(store);

  if (!readiness.ready) {
    const missing = readiness.checks
      .filter((c) => !c.completed)
      .flatMap((c) => c.missingDetails);
    throw new ServiceError(
      "VALIDATION_ERROR",
      `Store is not launch-ready yet. Missing: ${missing.join(", ")}`,
      400,
    );
  }

  const col = await getCollection<StoreDocument>(COLLECTIONS.STORES);
  const now = new Date();
  const nextStatus = store.status === "ACTIVE" ? "ACTIVE" : "PENDING_REVIEW";
  const nextLaunchStatus = store.status === "ACTIVE" ? "LIVE" : "PENDING_REVIEW";

  const updated = await col.findOneAndUpdate(
    { _id: store._id },
    {
      $set: {
        status: nextStatus,
        launchStatus: nextLaunchStatus,
        launchSubmittedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  await recordAuditLog({
    storeId: store._id,
    storeName: store.name,
    actor: adminUser,
    action: "STORE_LAUNCH_SUBMITTED",
    resourceType: "store",
    resourceId: store._id.toHexString(),
    summary: `Submitted ${store.name} for super-admin launch verification`,
  });

  return {
    store: serializeStore(updated ?? store),
    readiness,
  };
}

export interface PlatformStoreDetailItem {
  store: SerializedStore;
  readiness: StoreReadinessReport;
  usage: StoreUsageReport;
}

export async function listPlatformStoresOverview(params?: {
  status?: string;
  search?: string;
}): Promise<{
  summary: {
    totalStores: number;
    activeStores: number;
    onboardingStores: number;
    pendingReviewStores: number;
    suspendedStores: number;
    totalPlatformOrders: number;
    totalPlatformRevenue: number;
  };
  stores: PlatformStoreDetailItem[];
  plans: SerializedSaasPlan[];
}> {
  if (!isMongoConfigured()) {
    return {
      summary: {
        totalStores: 0,
        activeStores: 0,
        onboardingStores: 0,
        pendingReviewStores: 0,
        suspendedStores: 0,
        totalPlatformOrders: 0,
        totalPlatformRevenue: 0,
      },
      stores: [],
      plans: [],
    };
  }

  await ensurePrimaryStore();
  const [storesCol, ordersCol, plans] = await Promise.all([
    getCollection<StoreDocument>(COLLECTIONS.STORES),
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
    listSaasPlans(),
  ]);

  const allStores = await storesCol
    .find({})
    .sort({ isPrimary: -1, createdAt: -1 })
    .toArray();

  const summary = {
    totalStores: allStores.length,
    activeStores: allStores.filter((s) => s.status === "ACTIVE").length,
    onboardingStores: allStores.filter((s) => s.status === "ONBOARDING").length,
    pendingReviewStores: allStores.filter((s) => s.status === "PENDING_REVIEW")
      .length,
    suspendedStores: allStores.filter((s) => s.status === "SUSPENDED").length,
    totalPlatformOrders: 0,
    totalPlatformRevenue: 0,
  };

  const revAgg = await ordersCol
    .aggregate<{ totalOrders: number; totalRevenue: number }>([
      { $match: { orderStatus: { $ne: "CANCELLED" } } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: "$totalAmount" },
        },
      },
    ])
    .toArray();

  summary.totalPlatformOrders = revAgg[0]?.totalOrders ?? 0;
  summary.totalPlatformRevenue = revAgg[0]?.totalRevenue ?? 0;

  let filtered = allStores;
  if (params?.status && params.status !== "ALL") {
    filtered = filtered.filter((s) => s.status === params.status);
  }
  if (params?.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.ownerEmail ?? "").toLowerCase().includes(q),
    );
  }

  const storesWithStats = await Promise.all(
    filtered.map(async (store) => {
      const [readiness, usage] = await Promise.all([
        evaluateStoreLaunchReadiness(store),
        getStoreUsageReport(store),
      ]);
      return {
        store: serializeStore(store),
        readiness,
        usage,
      };
    }),
  );

  return { summary, stores: storesWithStats, plans };
}

export async function superAdminUpdateStore(
  superAdmin: PublicUser,
  storeIdRaw: string,
  rawInput: unknown,
): Promise<PlatformStoreDetailItem> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is required.", 503);
  }
  if (!ObjectId.isValid(storeIdRaw)) {
    throw new ServiceError("BAD_REQUEST", "Invalid store ID.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = superAdminStoreUpdateSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid store update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const storesCol = await getCollection<StoreDocument>(COLLECTIONS.STORES);
  const store = await storesCol.findOne({ _id: new ObjectId(storeIdRaw) });
  if (!store) {
    throw new ServiceError("NOT_FOUND", "Store not found.", 404);
  }

  const data = parsed.data;
  const now = new Date();
  const $set: Partial<StoreDocument> = { updatedAt: now };
  let auditAction: Parameters<typeof recordAuditLog>[0]["action"] = "PLAN_ASSIGNED";
  let auditSummary = `Updated store ${store.name}`;

  if (data.action === "APPROVE_LAUNCH" || data.status === "ACTIVE") {
    const readiness = await evaluateStoreLaunchReadiness(store);
    if (!readiness.ready) {
      const missing = readiness.checks
        .filter((c) => !c.completed)
        .flatMap((c) => c.missingDetails);
      throw new ServiceError(
        "VALIDATION_ERROR",
        `Cannot approve launch for incomplete store. Missing: ${missing.join(", ")}`,
        400,
      );
    }
    $set.status = "ACTIVE";
    $set.launchStatus = "LIVE";
    $set.launchApprovedAt = now;
    $set.launchApprovedBy = superAdmin.email;
    $set.launchReviewNotes = data.reviewNotes ?? "Approved by platform super admin";
    $set.suspendedAt = null;
    $set.suspendedReason = null;
    auditAction = "STORE_LAUNCH_APPROVED";
    auditSummary = `Approved & activated store ${store.name} (${store.slug})`;
  } else if (data.action === "REQUEST_CHANGES") {
    $set.status = "ONBOARDING";
    $set.launchStatus = "NEEDS_CHANGES";
    $set.launchReviewNotes =
      data.reviewNotes ?? "Please complete remaining setup requirements.";
    auditAction = "STORE_LAUNCH_CHANGES_REQUESTED";
    auditSummary = `Requested pre-launch changes for ${store.name}`;
  } else if (data.action === "SUSPEND_STORE" || data.status === "SUSPENDED") {
    if (store.isPrimary) {
      throw new ServiceError(
        "FORBIDDEN",
        "Primary flagship store cannot be suspended.",
        403,
      );
    }
    $set.status = "SUSPENDED";
    $set.suspendedAt = now;
    $set.suspendedReason = data.reason ?? "Suspended by platform administrator";
    auditAction = "STORE_SUSPENDED";
    auditSummary = `Suspended store ${store.name}: ${$set.suspendedReason}`;
  } else if (data.action === "REACTIVATE_STORE") {
    $set.status = store.launchStatus === "LIVE" ? "ACTIVE" : "ONBOARDING";
    $set.suspendedAt = null;
    $set.suspendedReason = null;
    auditAction = "STORE_REACTIVATED";
    auditSummary = `Reactivated store ${store.name}`;
  }

  if (data.planCode) {
    $set.planCode = data.planCode;
    auditAction = "PLAN_ASSIGNED";
    auditSummary = `Assigned ${data.planCode} plan to ${store.name}`;
  }
  if (data.subscriptionStatus) {
    $set.subscriptionStatus = data.subscriptionStatus;
  }
  if (data.featureLimitsOverride !== undefined) {
    $set.featureLimitsOverride = data.featureLimitsOverride;
  }

  const updated = await storesCol.findOneAndUpdate(
    { _id: store._id },
    { $set },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Store not found.", 404);
  }

  await recordAuditLog({
    storeId: updated._id,
    storeName: updated.name,
    actor: superAdmin,
    action: auditAction,
    resourceType: "store",
    resourceId: updated._id.toHexString(),
    summary: auditSummary,
    metadata: {
      planCode: updated.planCode,
      status: updated.status,
      launchStatus: updated.launchStatus,
    },
  });

  const [readiness, usage] = await Promise.all([
    evaluateStoreLaunchReadiness(updated),
    getStoreUsageReport(updated),
  ]);

  return {
    store: serializeStore(updated),
    readiness,
    usage,
  };
}
