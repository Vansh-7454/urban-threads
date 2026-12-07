import "server-only";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import { ensureAdminManagementIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import {
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { storeSettingsUpdateSchema } from "@/lib/validators/admin";
import type {
  SerializedStoreSettings,
  StoreSettingsDocument,
} from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import type { StoreDocument } from "@/types/saas";

export const DEFAULT_STORE_SETTINGS: SerializedStoreSettings = {
  storeName: SITE_CONFIG.name,
  tagline: SITE_CONFIG.tagline,
  logoUrl: "",
  primaryColor: "#4F234B",
  accentColor: "#B8734B",
  contactEmail: "care@urbanthreads.in",
  contactPhone: "+91 22 4890 2100",
  storeAddress:
    "Studio 4, Kala Ghoda Design Precinct, Fort, Mumbai, Maharashtra – 400001",
  currency: "INR",
  shippingCharge: SITE_CONFIG.shipping.standardShippingFeeInr,
  freeShippingThreshold: SITE_CONFIG.shipping.freeShippingThresholdInr,
  lowStockThreshold: 5,
  abandonedCartThresholdHours: 24,
  announcementText:
    "Complimentary pan-India delivery above ₹1,999 · Cash on Delivery available",
  returnPolicy:
    "Unworn garments with original tags may be returned or exchanged within 7 days of delivery.",
  shippingPolicy:
    "Orders dispatch within 24–48 business hours across metro and pan-India pin codes.",
  privacyPolicy:
    "Customer contact and shipping details are used exclusively for order fulfillment and requested notifications.",
  termsPolicy:
    "Standard URBAN THREADS retail terms and Cash-on-Delivery verification guidelines apply.",
  updatedAt: null,
};

function serializeSettings(doc: StoreSettingsDocument): SerializedStoreSettings {
  return {
    storeName: doc.storeName,
    tagline: doc.tagline,
    logoUrl: doc.logoUrl,
    primaryColor: doc.primaryColor ?? "#4F234B",
    accentColor: doc.accentColor ?? "#B8734B",
    contactEmail: doc.contactEmail,
    contactPhone: doc.contactPhone,
    storeAddress: doc.storeAddress,
    currency: doc.currency,
    shippingCharge: doc.shippingCharge,
    freeShippingThreshold: doc.freeShippingThreshold,
    lowStockThreshold: doc.lowStockThreshold,
    abandonedCartThresholdHours: doc.abandonedCartThresholdHours ?? 24,
    announcementText: doc.announcementText ?? "",
    returnPolicy: doc.returnPolicy ?? "",
    shippingPolicy: doc.shippingPolicy ?? "",
    privacyPolicy: doc.privacyPolicy ?? "",
    termsPolicy: doc.termsPolicy ?? "",
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}

const SETTINGS_CACHE_TTL_MS = 30_000;

declare global {
  var __utStoreSettingsCache:
    | Map<string, { value: SerializedStoreSettings; expiresAt: number }>
    | undefined;
}

const settingsCache =
  globalThis.__utStoreSettingsCache ??
  (globalThis.__utStoreSettingsCache = new Map());

/**
 * Retrieves active store settings from MongoDB (per storeId when provided,
 * defaulting cleanly to the primary flagship store), with a short 30s memory cache.
 */
export async function getStoreSettings(
  storeSlugOrId?: string | null,
): Promise<SerializedStoreSettings> {
  if (!isMongoConfigured()) {
    return DEFAULT_STORE_SETTINGS;
  }

  const cacheKey = storeSlugOrId?.trim().toLowerCase() || "__default__";
  const cached = settingsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const store = await resolvePublicStoreScope(storeSlugOrId);
    const col = await getCollection<StoreSettingsDocument>(
      COLLECTIONS.STORE_SETTINGS,
    );
    const key = store.isPrimary ? "global" : `store:${store._id.toHexString()}`;
    const doc = await col.findOne({ key });
    const serialized = !doc
      ? {
          ...DEFAULT_STORE_SETTINGS,
          storeName: store.name,
          tagline: store.tagline,
          logoUrl: store.branding.logoUrl,
          primaryColor: store.branding.primaryColor,
          accentColor: store.branding.accentColor,
          contactEmail: store.ownerEmail ?? DEFAULT_STORE_SETTINGS.contactEmail,
          returnPolicy: store.policies.returnPolicy,
          shippingPolicy: store.policies.shippingPolicy,
          privacyPolicy: store.policies.privacyPolicy,
          termsPolicy: store.policies.termsPolicy,
        }
      : serializeSettings(doc);
    settingsCache.set(cacheKey, {
      value: serialized,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    });
    return serialized;
  } catch (error) {
    console.error("[Store Settings] Failed to read settings:", error);
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function updateStoreSettings(
  adminUser: PublicUser,
  rawInput: unknown,
): Promise<SerializedStoreSettings> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Store settings persistence requires MongoDB configuration.",
      503,
    );
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = storeSettingsUpdateSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid store settings.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const store = await resolveAdminStoreScope(adminUser);
  await ensureAdminManagementIndexes();
  const [col, storesCol] = await Promise.all([
    getCollection<StoreSettingsDocument>(COLLECTIONS.STORE_SETTINGS),
    getCollection<StoreDocument>(COLLECTIONS.STORES),
  ]);
  const now = new Date();
  const data = parsed.data;
  const key = store.isPrimary ? "global" : `store:${store._id.toHexString()}`;

  const updated = await col.findOneAndUpdate(
    { key },
    {
      $set: {
        storeId: store._id,
        key,
        storeName: data.storeName,
        tagline: data.tagline,
        logoUrl: data.logoUrl,
        primaryColor: data.primaryColor ?? store.branding.primaryColor,
        accentColor: data.accentColor ?? store.branding.accentColor,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        storeAddress: data.storeAddress,
        currency: "INR",
        shippingCharge: data.shippingCharge,
        freeShippingThreshold: data.freeShippingThreshold,
        lowStockThreshold: data.lowStockThreshold,
        abandonedCartThresholdHours: data.abandonedCartThresholdHours,
        announcementText: data.announcementText,
        ...(data.returnPolicy !== undefined ? { returnPolicy: data.returnPolicy } : {}),
        ...(data.shippingPolicy !== undefined ? { shippingPolicy: data.shippingPolicy } : {}),
        ...(data.privacyPolicy !== undefined ? { privacyPolicy: data.privacyPolicy } : {}),
        ...(data.termsPolicy !== undefined ? { termsPolicy: data.termsPolicy } : {}),
        updatedBy: adminUser.id,
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  await storesCol.updateOne(
    { _id: store._id },
    {
      $set: {
        name: data.storeName,
        tagline: data.tagline,
        "branding.logoUrl": data.logoUrl,
        ...(data.primaryColor ? { "branding.primaryColor": data.primaryColor } : {}),
        ...(data.accentColor ? { "branding.accentColor": data.accentColor } : {}),
        ...(data.returnPolicy !== undefined ? { "policies.returnPolicy": data.returnPolicy } : {}),
        ...(data.shippingPolicy !== undefined ? { "policies.shippingPolicy": data.shippingPolicy } : {}),
        ...(data.privacyPolicy !== undefined ? { "policies.privacyPolicy": data.privacyPolicy } : {}),
        ...(data.termsPolicy !== undefined ? { "policies.termsPolicy": data.termsPolicy } : {}),
        updatedAt: now,
      },
    },
  );

  await recordAuditLog({
    storeId: store._id,
    storeName: data.storeName,
    actor: adminUser,
    action: "STORE_SETTINGS_UPDATED",
    resourceType: "storeSettings",
    resourceId: store._id.toHexString(),
    summary: `Updated store settings & policies for ${data.storeName}`,
    metadata: {
      shippingCharge: data.shippingCharge,
      freeShippingThreshold: data.freeShippingThreshold,
      lowStockThreshold: data.lowStockThreshold,
    },
  });

  settingsCache.clear();
  return updated ? serializeSettings(updated) : DEFAULT_STORE_SETTINGS;
}
