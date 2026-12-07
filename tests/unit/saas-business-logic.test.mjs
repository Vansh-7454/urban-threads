import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeOrderPricingBreakdown } from "../../src/lib/saas/pricing.ts";
import {
  evaluateStoreReadinessChecks,
  isPlanLimitExceeded,
  mergePlanLimits,
} from "../../src/lib/saas/readiness.ts";
import {
  redactSensitiveString,
  sanitizeAuditMetadata,
} from "../../src/lib/saas/redaction.ts";
import {
  canCustomerCancelOrder,
  isAllowedOrderStatusTransition,
} from "../../src/types/order.ts";

describe("SaaS Order Pricing & Discount Math", () => {
  it("computes subtotal, coupon, loyalty, and standard shipping fee accurately", () => {
    const breakdown = computeOrderPricingBreakdown({
      items: [
        { unitPrice: 1200, quantity: 1 },
        { unitPrice: 400, quantity: 1 },
      ],
      shippingCharge: 149,
      freeShippingThreshold: 1999,
      couponDiscountAmount: 200,
      loyaltyPointsRedeemed: 100,
      loyaltyRupeePerPoint: 1,
    });

    assert.equal(breakdown.subtotal, 1600);
    assert.equal(breakdown.couponDiscount, 200);
    assert.equal(breakdown.loyaltyDiscount, 100);
    assert.equal(breakdown.shippingFee, 149);
    assert.equal(breakdown.totalAmount, 1449);
  });

  it("applies free shipping when discounted subtotal meets threshold", () => {
    const breakdown = computeOrderPricingBreakdown({
      items: [{ unitPrice: 2500, quantity: 1 }],
      shippingCharge: 149,
      freeShippingThreshold: 1999,
      couponDiscountAmount: 300,
    });

    assert.equal(breakdown.couponDiscount, 300);
    assert.equal(breakdown.shippingFee, 0);
    assert.equal(breakdown.totalAmount, 2200);
  });

  it("caps excessive discounts cleanly without producing negative totals", () => {
    const breakdown = computeOrderPricingBreakdown({
      items: [{ unitPrice: 2500, quantity: 1 }],
      shippingCharge: 149,
      freeShippingThreshold: 1999,
      couponDiscountAmount: 9999,
      loyaltyPointsRedeemed: 500,
    });

    assert.equal(breakdown.couponDiscount, 2500);
    assert.equal(breakdown.loyaltyDiscount, 0);
    assert.equal(breakdown.shippingFee, 149);
    assert.equal(breakdown.totalAmount, 149);
  });
});

describe("Store Launch Readiness Checklist Evaluation", () => {
  const baseCompleteInput = {
    storeName: "Atelier Jaipur",
    tagline: "Handcrafted Linen Apparel",
    logoUrl: "/images/brand/logo.png",
    primaryColor: "#4F234B",
    contactEmail: "hello@atelierjaipur.in",
    contactPhone: "+91 98200 12345",
    storeAddress: "MI Road, Jaipur, Rajasthan 302001",
    shippingCharge: 149,
    freeShippingThreshold: 1999,
    shiprocketConfigured: false,
    returnPolicy: "Returns accepted within 7 days of delivery with intact tags.",
    shippingPolicy: "Orders dispatch within 24–48 business hours via courier.",
    privacyPolicy: "Personal data is encrypted and used only for order delivery.",
    activeProductCount: 3,
    activeCategoryCount: 1,
    activeAdminCount: 1,
  };

  it("marks store as launch-ready only when all 6 sections are complete", () => {
    const readyReport = evaluateStoreReadinessChecks(baseCompleteInput);
    assert.equal(readyReport.ready, true);
    assert.equal(readyReport.completedCount, 6);
    assert.equal(readyReport.totalCount, 6);
    assert.equal(readyReport.percentage, 100);
  });

  it("blocks completeness when branding, products, policies, or admin account are missing", () => {
    const incomplete = evaluateStoreReadinessChecks({
      ...baseCompleteInput,
      logoUrl: "",
      activeProductCount: 0,
      privacyPolicy: "short",
      activeAdminCount: 0,
    });

    assert.equal(incomplete.ready, false);
    assert.equal(incomplete.completedCount, 2);
    const failedKeys = incomplete.checks
      .filter((c) => !c.completed)
      .map((c) => c.key);
    assert.deepEqual(failedKeys, [
      "branding",
      "catalog",
      "policies",
      "adminAccount",
    ]);
  });
});

describe("Plan Limit & Feature Override Helpers", () => {
  it("enforces finite caps and treats 0 as unlimited", () => {
    assert.equal(isPlanLimitExceeded(1, 1), true);
    assert.equal(isPlanLimitExceeded(0, 1), false);
    assert.equal(isPlanLimitExceeded(5000, 0), false);
  });

  it("merges per-store plan limit overrides accurately", () => {
    const merged = mergePlanLimits(
      {
        maxProducts: 50,
        maxCategories: 20,
        maxMonthlyOrders: 500,
        maxAdminUsers: 3,
        customBrandingEnabled: true,
        customShippingProviderEnabled: false,
        auditLogRetentionDays: 30,
      },
      { maxProducts: 2, customShippingProviderEnabled: true },
    );

    assert.equal(merged.maxProducts, 2);
    assert.equal(merged.maxCategories, 20);
    assert.equal(merged.customShippingProviderEnabled, true);
  });
});

describe("Audit Log Sensitive Field Redaction", () => {
  it("strips passwords, hashes, tokens, API keys, and connection credentials", () => {
    const sanitized = sanitizeAuditMetadata({
      storeName: "Atelier Jaipur",
      password: "MySecretPassword123",
      passwordHash: "$2a$12$abcdef",
      sessionToken: "raw-session-token",
      apiKey: "re_1234567890abcdef",
      nested: {
        webhookSecret: "sec_99999",
        safeField: "kept-intact",
      },
    });

    assert.equal(sanitized?.storeName, "Atelier Jaipur");
    assert.equal(sanitized?.password, "[REDACTED]");
    assert.equal(sanitized?.passwordHash, "[REDACTED]");
    assert.equal(sanitized?.sessionToken, "[REDACTED]");
    assert.equal(sanitized?.apiKey, "[REDACTED]");
    assert.deepEqual(sanitized?.nested, {
      webhookSecret: "[REDACTED]",
      safeField: "kept-intact",
    });

    const redactedUrl = redactSensitiveString(
      "Error connecting mongodb+srv://user:pass@cluster0.mongodb.net/db with Bearer abc123",
    );
    assert.equal(redactedUrl.includes("pass"), false);
    assert.equal(redactedUrl.includes("abc123"), false);
  });
});

describe("Order Status Transition & Cancellation Rules", () => {
  it("permits valid forward order transitions and blocks invalid or terminal moves", () => {
    assert.equal(isAllowedOrderStatusTransition("PLACED", "CONFIRMED"), true);
    assert.equal(isAllowedOrderStatusTransition("PLACED", "DELIVERED"), false);
    assert.equal(isAllowedOrderStatusTransition("DELIVERED", "CANCELLED"), false);
    assert.equal(isAllowedOrderStatusTransition("CANCELLED", "CONFIRMED"), false);
  });

  it("allows customer online cancellation only prior to dispatch", () => {
    assert.equal(canCustomerCancelOrder("PLACED"), true);
    assert.equal(canCustomerCancelOrder("PACKED"), true);
    assert.equal(canCustomerCancelOrder("SHIPPED"), false);
    assert.equal(canCustomerCancelOrder("DELIVERED"), false);
  });
});
