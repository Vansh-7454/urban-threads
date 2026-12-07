import { z } from "zod";
import { emailSchema, objectIdSchema } from "@/lib/validation";
import { COUPON_DISCOUNT_TYPES, REVIEW_STATUSES } from "@/types/admin";

export const adminProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
  search: z.string().trim().max(120).optional(),
  categoryId: objectIdSchema.optional(),
  status: z.enum(["all", "active", "inactive"]).default("all"),
});

export const adminCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "active", "inactive"]).default("all"),
});

export const adminToggleCustomerStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const adminInventoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  search: z.string().trim().max(120).optional(),
  stockFilter: z
    .enum(["ALL", "IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"])
    .default("ALL"),
});

export const adminInventoryUpdateSchema = z
  .object({
    productId: objectIdSchema,
    variantSku: z.string().trim().max(80).nullable().optional(),
    size: z.string().trim().max(30).nullable().optional(),
    color: z.string().trim().max(50).nullable().optional(),
    newStock: z
      .number()
      .int("Stock quantity must be a whole number")
      .min(0, "Stock quantity cannot be negative")
      .max(100000, "Stock quantity exceeds maximum limit"),
    reason: z
      .string()
      .trim()
      .min(2, "Please provide a reason for this stock adjustment")
      .max(240, "Reason must be 240 characters or fewer"),
  })
  .strict();

export const adminBulkInventoryUpdateSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(2, "Please provide a reason for this bulk adjustment")
      .max(240, "Reason must be 240 characters or fewer"),
    items: z
      .array(
        z
          .object({
            productId: objectIdSchema,
            variantSku: z.string().trim().max(80).nullable().optional(),
            newStock: z
              .number()
              .int("Stock quantity must be a whole number")
              .min(0, "Stock quantity cannot be negative")
              .max(100000, "Stock quantity exceeds maximum limit"),
          })
          .strict(),
      )
      .min(1, "Select at least one SKU or variant to update")
      .max(50, "Maximum 50 inventory lines per bulk update"),
  })
  .strict();

export const couponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Coupon code must be at least 3 characters")
      .max(24, "Coupon code must be 24 characters or fewer")
      .regex(
        /^[A-Z0-9_-]+$/,
        "Coupon code may only contain uppercase letters, numbers, hyphens, and underscores",
      ),
    description: z
      .string()
      .trim()
      .min(3, "Description is required")
      .max(200, "Description must not exceed 200 characters"),
    discountType: z.enum(COUPON_DISCOUNT_TYPES),
    discountValue: z.number().positive("Discount value must be greater than 0"),
    minOrderValue: z
      .number()
      .min(0, "Minimum order value cannot be negative")
      .default(0),
    maxDiscountAmount: z.number().positive().nullable().optional().default(null),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date"),
    expiryDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid expiry date"),
    usageLimit: z
      .number()
      .int()
      .min(1, "Usage limit must be at least 1")
      .nullable()
      .optional()
      .default(null),
    perCustomerLimit: z
      .number()
      .int()
      .min(1, "Per-customer limit must be at least 1")
      .max(50)
      .default(1),
    isActive: z.boolean().default(true),
  })
  .strict()
  .refine(
    (data) =>
      data.discountType !== "PERCENTAGE" ||
      (data.discountValue >= 1 && data.discountValue <= 90),
    {
      path: ["discountValue"],
      message: "Percentage discount must be between 1% and 90%",
    },
  )
  .refine(
    (data) => Date.parse(data.expiryDate) > Date.parse(data.startDate),
    {
      path: ["expiryDate"],
      message: "Expiry date must be after start date",
    },
  );

export const updateCouponSchema = z
  .object({
    description: z.string().trim().min(3).max(200).optional(),
    discountType: z.enum(COUPON_DISCOUNT_TYPES).optional(),
    discountValue: z.number().positive().optional(),
    minOrderValue: z.number().min(0).optional(),
    maxDiscountAmount: z.number().positive().nullable().optional(),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date")
      .optional(),
    expiryDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid expiry date")
      .optional(),
    usageLimit: z.number().int().min(1).nullable().optional(),
    perCustomerLimit: z.number().int().min(1).max(50).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const applyCouponSchema = z
  .object({
    code: z.string().trim().toUpperCase().min(1, "Enter a coupon code").max(30),
  })
  .strict();

export const submitCustomerReviewSchema = z
  .object({
    productId: z.string().trim().min(1).max(120),
    productSlug: z.string().trim().max(140).optional(),
    rating: z.number().int().min(1, "Select a rating").max(5),
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(100, "Title must be 100 characters or fewer"),
    comment: z
      .string()
      .trim()
      .min(10, "Review comment must be at least 10 characters")
      .max(1200, "Review comment must be 1200 characters or fewer"),
  })
  .strict();

export const adminReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["ALL", ...REVIEW_STATUSES]).default("ALL"),
  search: z.string().trim().max(120).optional(),
});

export const adminModerateReviewSchema = z
  .object({
    reviewId: objectIdSchema,
    status: z.enum(REVIEW_STATUSES),
  })
  .strict();

export const storeSettingsUpdateSchema = z
  .object({
    storeName: z.string().trim().min(2).max(80),
    tagline: z.string().trim().min(2).max(140),
    logoUrl: z
      .string()
      .trim()
      .max(300)
      .refine(
        (val) =>
          val === "" || val.startsWith("/") || val.startsWith("https://"),
        "Logo URL must be empty, a relative path (/...), or an https:// URL",
      ),
    contactEmail: emailSchema,
    contactPhone: z.string().trim().min(6).max(30),
    storeAddress: z.string().trim().min(5).max(300),
    currency: z.literal("INR"),
    shippingCharge: z
      .number()
      .int()
      .min(0, "Shipping charge cannot be negative")
      .max(5000),
    freeShippingThreshold: z
      .number()
      .int()
      .min(0, "Free shipping threshold cannot be negative")
      .max(100000),
    lowStockThreshold: z
      .number()
      .int()
      .min(1, "Low-stock threshold must be at least 1")
      .max(500),
    abandonedCartThresholdHours: z
      .number()
      .int()
      .min(1, "Abandoned cart threshold must be at least 1 hour")
      .max(720, "Abandoned cart threshold cannot exceed 720 hours")
      .optional()
      .default(24),
    announcementText: z.string().trim().max(240).optional().default(""),
    primaryColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    accentColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    returnPolicy: z.string().trim().max(4000).optional(),
    shippingPolicy: z.string().trim().max(4000).optional(),
    privacyPolicy: z.string().trim().max(4000).optional(),
    termsPolicy: z.string().trim().max(4000).optional(),
  })
  .strict();

export const markNotificationsSchema = z
  .object({
    notificationId: objectIdSchema.optional(),
    markAll: z.boolean().optional(),
  })
  .strict()
  .refine(
    (d) => Boolean(d.notificationId || d.markAll),
    "Provide notificationId or markAll: true",
  );
