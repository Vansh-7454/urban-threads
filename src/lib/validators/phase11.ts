import { z } from "zod";
import { emailSchema, objectIdSchema } from "@/lib/validation";
import {
  ANALYTICS_PERIODS,
  CAMPAIGN_PLACEMENTS,
  FAQ_CATEGORIES,
  REFUND_STATUSES,
  RETURN_REASON_CATEGORIES,
  RETURN_REQUEST_TYPES,
  RETURN_STATUSES,
  SUPPORT_TICKET_STATUSES,
} from "@/types/phase11";

export const adminAnalyticsQuerySchema = z.object({
  period: z.enum(ANALYTICS_PERIODS).default("daily"),
});

export const campaignInputSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    badgeText: z.string().trim().min(2).max(50),
    subtitle: z.string().trim().min(4).max(240),
    discountHighlight: z.string().trim().min(2).max(60),
    linkedCouponCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(24)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    ctaLabel: z.string().trim().min(2).max(40).default("Shop Edit"),
    ctaHref: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((v) => v.startsWith("/"), "CTA link must be a storefront path (/...)"),
    placement: z.enum(CAMPAIGN_PLACEMENTS).default("HOMEPAGE_BANNER"),
    priority: z.coerce.number().int().min(0).max(100).default(10),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date"),
    endDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid end date"),
    isActive: z.boolean().default(true),
  })
  .strict()
  .refine(
    (d) => Date.parse(d.endDate) > Date.parse(d.startDate),
    {
      path: ["endDate"],
      message: "Campaign end date must be after start date",
    },
  );

export const updateCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    badgeText: z.string().trim().min(2).max(50).optional(),
    subtitle: z.string().trim().min(4).max(240).optional(),
    discountHighlight: z.string().trim().min(2).max(60).optional(),
    linkedCouponCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(24)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    ctaLabel: z.string().trim().min(2).max(40).optional(),
    ctaHref: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((v) => v.startsWith("/"), "CTA link must start with /")
      .optional(),
    placement: z.enum(CAMPAIGN_PLACEMENTS).optional(),
    priority: z.coerce.number().int().min(0).max(100).optional(),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date")
      .optional(),
    endDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid end date")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const submitReturnRequestSchema = z
  .object({
    requestType: z.enum(RETURN_REQUEST_TYPES),
    reasonCategory: z.enum(RETURN_REASON_CATEGORIES),
    reasonDetails: z
      .string()
      .trim()
      .min(8, "Please describe the reason (at least 8 characters)")
      .max(600, "Description must not exceed 600 characters"),
    items: z
      .array(
        z.object({
          productId: objectIdSchema,
          selectedSize: z.string().trim().min(1).max(30),
          selectedColor: z.string().trim().min(1).max(50),
          quantity: z.number().int().min(1).max(20),
        }),
      )
      .min(1, "Select at least one item for return or replacement"),
  })
  .strict();

export const adminUpdateReturnSchema = z
  .object({
    status: z.enum(RETURN_STATUSES),
    refundStatus: z.enum(REFUND_STATUSES).optional(),
    refundMethodNote: z
      .string()
      .trim()
      .max(240)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    adminNotes: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .strict();

export const sendAbandonedCartSchema = z
  .object({
    thresholdHours: z.coerce.number().int().min(1).max(720).default(24),
    userIds: z.array(objectIdSchema).max(50).optional(),
  })
  .strict();

export const faqInputSchema = z
  .object({
    question: z.string().trim().min(5).max(220),
    answer: z.string().trim().min(8).max(1600),
    category: z.enum(FAQ_CATEGORIES).default("GENERAL"),
    displayOrder: z.coerce.number().int().min(0).max(500).default(1),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateFaqSchema = faqInputSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  "Provide at least one field to update",
);

export const createSupportTicketSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: emailSchema,
    orderNumber: z
      .string()
      .trim()
      .toUpperCase()
      .max(30)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    category: z.string().trim().min(2).max(60).default("Order Issues"),
    subject: z.string().trim().min(4).max(140),
    message: z.string().trim().min(10).max(2000),
  })
  .strict();

export const adminUpdateSupportTicketSchema = z
  .object({
    status: z.enum(SUPPORT_TICKET_STATUSES),
    adminReply: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .strict();

export const loyaltyPreviewSchema = z
  .object({
    pointsToRedeem: z.coerce.number().int().min(0).max(100000),
  })
  .strict();
