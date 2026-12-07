import { z } from "zod";
import {
  AUDIT_ACTIONS,
  PLATFORM_ERROR_RETRY_STATUSES,
  SAAS_PLAN_CODES,
  STORE_STATUSES,
  SUBSCRIPTION_STATUSES,
} from "@/types/saas";

export const storeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Store slug must be at least 3 characters.")
  .max(48, "Store slug must be under 48 characters.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Store slug may only contain lowercase letters, numbers, and hyphens.",
  )
  .refine(
    (s) => !["admin", "platform", "api", "account", "login", "register", "onboarding"].includes(s),
    "This slug is reserved by the platform.",
  );

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Enter a valid 6-digit hex colour (e.g. #4F234B).");

export const createOnboardingInviteSchema = z.object({
  storeName: z.string().trim().min(2).max(80),
  storeSlug: storeSlugSchema,
  ownerName: z.string().trim().min(2).max(80),
  ownerEmail: z.string().trim().toLowerCase().email().max(120),
  planCode: z.enum(SAAS_PLAN_CODES).default("STARTER"),
  expiresInHours: z.coerce.number().int().min(1).max(336).default(72),
});

export const completeOnboardingSchema = z.object({
  ownerFirstName: z.string().trim().min(1).max(60),
  ownerLastName: z.string().trim().min(1).max(60),
  ownerPhone: z.string().trim().min(8).max(20),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100),
  storeName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(140),
  logoUrl: z.string().trim().max(500).default(""),
  primaryColor: hexColorSchema.default("#4F234B"),
  accentColor: hexColorSchema.default("#B8734B"),
  contactEmail: z.string().trim().toLowerCase().email().max(120),
  contactPhone: z.string().trim().min(6).max(40),
  storeAddress: z.string().trim().min(5).max(300),
  shippingCharge: z.coerce.number().min(0).max(5000).default(149),
  freeShippingThreshold: z.coerce.number().min(0).max(50000).default(1999),
  announcementText: z.string().trim().max(240).default(""),
  returnPolicy: z
    .string()
    .trim()
    .min(15, "Return policy must describe eligibility clearly (at least 15 chars).")
    .max(4000),
  shippingPolicy: z
    .string()
    .trim()
    .min(15, "Shipping policy must describe dispatch timelines clearly.")
    .max(4000),
  privacyPolicy: z
    .string()
    .trim()
    .min(15, "Privacy policy must be at least 15 characters.")
    .max(4000),
  termsPolicy: z.string().trim().max(4000).default(""),
});

export const superAdminStoreUpdateSchema = z.object({
  action: z
    .enum([
      "APPROVE_LAUNCH",
      "REQUEST_CHANGES",
      "SUSPEND_STORE",
      "REACTIVATE_STORE",
      "UPDATE_PLAN",
    ])
    .optional(),
  status: z.enum(STORE_STATUSES).optional(),
  planCode: z.enum(SAAS_PLAN_CODES).optional(),
  subscriptionStatus: z.enum(SUBSCRIPTION_STATUSES).optional(),
  reviewNotes: z.string().trim().max(500).optional(),
  reason: z.string().trim().max(300).optional(),
  featureLimitsOverride: z
    .object({
      maxProducts: z.coerce.number().int().min(0).max(100000).optional(),
      maxCategories: z.coerce.number().int().min(0).max(10000).optional(),
      maxMonthlyOrders: z.coerce.number().int().min(0).max(1000000).optional(),
      maxAdminUsers: z.coerce.number().int().min(1).max(500).optional(),
      customBrandingEnabled: z.boolean().optional(),
      customShippingProviderEnabled: z.boolean().optional(),
      auditLogRetentionDays: z.coerce.number().int().min(7).max(3650).optional(),
    })
    .nullable()
    .optional(),
});

export const updateSaasPlanSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().min(5).max(240).optional(),
  monthlyPriceInr: z.coerce.number().min(0).max(500000).optional(),
  isActive: z.boolean().optional(),
  limits: z
    .object({
      maxProducts: z.coerce.number().int().min(0).max(100000),
      maxCategories: z.coerce.number().int().min(0).max(10000),
      maxMonthlyOrders: z.coerce.number().int().min(0).max(1000000),
      maxAdminUsers: z.coerce.number().int().min(1).max(500),
      customBrandingEnabled: z.boolean(),
      customShippingProviderEnabled: z.boolean(),
      auditLogRetentionDays: z.coerce.number().int().min(7).max(3650),
    })
    .optional(),
});

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  storeId: z.string().trim().max(64).optional(),
  actorRole: z.enum(["customer", "admin", "super_admin", "system"]).optional(),
});

export const reliabilityRetrySchema = z.object({
  kind: z.enum(["platform_error", "email_log"]),
  id: z.string().trim().min(12).max(64),
  markResolvedOnly: z.boolean().optional(),
});

export const platformErrorQuerySchema = z.object({
  status: z.enum(PLATFORM_ERROR_RETRY_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
