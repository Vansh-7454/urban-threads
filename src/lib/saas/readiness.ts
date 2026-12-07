import type {
  SaasPlanLimits,
  StoreReadinessCheck,
  StoreReadinessReport,
} from "../../types/saas";

export interface ReadinessEvaluationInput {
  storeName: string;
  tagline: string;
  logoUrl: string;
  primaryColor: string;
  contactEmail: string;
  contactPhone: string;
  storeAddress: string;
  shippingCharge: number;
  freeShippingThreshold: number;
  shiprocketConfigured: boolean;
  returnPolicy: string;
  shippingPolicy: string;
  privacyPolicy: string;
  activeProductCount: number;
  activeCategoryCount: number;
  activeAdminCount: number;
}

/**
 * Evaluates all 6 launch readiness criteria required before a client store
 * may be approved for live operation.
 */
export function evaluateStoreReadinessChecks(
  input: ReadinessEvaluationInput,
): StoreReadinessReport {
  const brandingMissing: string[] = [];
  if (!input.storeName.trim()) brandingMissing.push("Store name");
  if (!input.tagline.trim()) brandingMissing.push("Brand tagline");
  if (!input.logoUrl.trim()) brandingMissing.push("Store logo uploaded or linked");
  if (!input.primaryColor.trim()) brandingMissing.push("Brand primary colour");

  const catalogMissing: string[] = [];
  if (input.activeCategoryCount < 1) {
    catalogMissing.push("At least 1 active category");
  }
  if (input.activeProductCount < 1) {
    catalogMissing.push("At least 1 active product");
  }

  const contactMissing: string[] = [];
  if (!input.contactEmail.trim() || !input.contactEmail.includes("@")) {
    contactMissing.push("Valid support email address");
  }
  if (!input.contactPhone.trim()) {
    contactMissing.push("Customer support phone");
  }
  if (!input.storeAddress.trim()) {
    contactMissing.push("Business / studio address");
  }

  const shippingMissing: string[] = [];
  if (!Number.isFinite(input.shippingCharge) || input.shippingCharge < 0) {
    shippingMissing.push("Standard shipping fee");
  }
  if (
    !Number.isFinite(input.freeShippingThreshold) ||
    input.freeShippingThreshold < 0
  ) {
    shippingMissing.push("Free-shipping threshold");
  }

  const policiesMissing: string[] = [];
  if (input.returnPolicy.trim().length < 15) {
    policiesMissing.push("Return & exchange policy");
  }
  if (input.shippingPolicy.trim().length < 15) {
    policiesMissing.push("Shipping & dispatch policy");
  }
  if (input.privacyPolicy.trim().length < 15) {
    policiesMissing.push("Privacy policy");
  }

  const adminMissing: string[] = [];
  if (input.activeAdminCount < 1) {
    adminMissing.push("At least 1 active store owner admin account");
  }

  const checks: StoreReadinessCheck[] = [
    {
      key: "branding",
      label: "Store Branding & Logo",
      description:
        "Store name, tagline, brand colour, and uploaded or linked brand logo.",
      completed: brandingMissing.length === 0,
      missingDetails: brandingMissing,
      fixHref: "/admin/settings",
    },
    {
      key: "catalog",
      label: "Products & Categories",
      description: "At least one active category and one active garment live.",
      completed: catalogMissing.length === 0,
      missingDetails: catalogMissing,
      fixHref: "/admin/products/new",
    },
    {
      key: "contact",
      label: "Contact Details",
      description: "Support email, phone number, and studio address configured.",
      completed: contactMissing.length === 0,
      missingDetails: contactMissing,
      fixHref: "/admin/settings",
    },
    {
      key: "shipping",
      label: "Shipping Configuration",
      description: input.shiprocketConfigured
        ? "Shiprocket credentials active and delivery thresholds configured."
        : "Manual Courier dispatch mode ready and delivery rates configured.",
      completed: shippingMissing.length === 0,
      missingDetails: shippingMissing,
      fixHref: "/admin/settings",
    },
    {
      key: "policies",
      label: "Store Policies",
      description:
        "Return, shipping, and privacy policies published for shoppers.",
      completed: policiesMissing.length === 0,
      missingDetails: policiesMissing,
      fixHref: "/admin/settings",
    },
    {
      key: "adminAccount",
      label: "Store Admin Account",
      description: "Active store-owner account bound to this workspace.",
      completed: adminMissing.length === 0,
      missingDetails: adminMissing,
      fixHref: "/admin/onboarding",
    },
  ];

  const completedCount = checks.filter((c) => c.completed).length;
  const totalCount = checks.length;
  return {
    ready: completedCount === totalCount,
    completedCount,
    totalCount,
    percentage: Math.round((completedCount / totalCount) * 100),
    checks,
  };
}

export function isPlanLimitExceeded(
  currentCount: number,
  maxAllowed: number,
): boolean {
  if (maxAllowed <= 0) return false; // <=0 denotes unlimited
  return currentCount >= maxAllowed;
}

export function mergePlanLimits(
  planLimits: SaasPlanLimits,
  override?: Partial<SaasPlanLimits> | null,
): SaasPlanLimits {
  if (!override) return planLimits;
  return {
    maxProducts: override.maxProducts ?? planLimits.maxProducts,
    maxCategories: override.maxCategories ?? planLimits.maxCategories,
    maxMonthlyOrders:
      override.maxMonthlyOrders ?? planLimits.maxMonthlyOrders,
    maxAdminUsers: override.maxAdminUsers ?? planLimits.maxAdminUsers,
    customBrandingEnabled:
      override.customBrandingEnabled ?? planLimits.customBrandingEnabled,
    customShippingProviderEnabled:
      override.customShippingProviderEnabled ??
      planLimits.customShippingProviderEnabled,
    auditLogRetentionDays:
      override.auditLogRetentionDays ?? planLimits.auditLogRetentionDays,
  };
}
