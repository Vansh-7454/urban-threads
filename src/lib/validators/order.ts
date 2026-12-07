import { z } from "zod";
import { objectIdSchema } from "@/lib/validation";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/types/order";

export const orderNumberParamSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^UT-\d{8}-[A-Z0-9]{6,10}$/, "Invalid order number format");

export const createOrderSchema = z
  .object({
    addressId: objectIdSchema,
    paymentMethod: z.literal("COD", {
      errorMap: () => ({
        message: "Only Cash on Delivery (COD) is supported in this phase",
      }),
    }),
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "Invalid idempotency key")
      .max(120, "Idempotency key is too long")
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid idempotency key format"),
    couponCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(30)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    redeemLoyaltyPoints: z.coerce
      .number()
      .int()
      .min(0)
      .max(100000)
      .optional()
      .default(0),
    store: z.string().trim().max(64).optional(),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const cancelOrderSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(280, "Cancellation reason must be 280 characters or fewer")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .strict();

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const customerOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const SHIPPING_FILTER_VALUES = [
  "ALL",
  "NEEDS_SHIPMENT",
  "HAS_TRACKING",
  "DELAYED",
  "SHIPROCKET",
  "MANUAL",
] as const;

export type ShippingFilterValue = (typeof SHIPPING_FILTER_VALUES)[number];

export const adminOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  orderStatus: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  shippingFilter: z.enum(SHIPPING_FILTER_VALUES).default("ALL"),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  sort: z
    .enum(["newest", "oldest", "total-desc", "total-asc"])
    .default("newest"),
});

export const adminUpdateOrderStatusSchema = z
  .object({
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    note: z
      .string()
      .trim()
      .max(300, "Status note must not exceed 300 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    internalNote: z
      .string()
      .trim()
      .max(500, "Internal note must not exceed 500 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .strict()
  .refine(
    (data) => Boolean(data.orderStatus || data.internalNote),
    "Provide a new order status or an internal note",
  );

export const adminUpdateShippingSchema = z
  .object({
    courierName: z
      .string()
      .trim()
      .max(80, "Courier name must not exceed 80 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    trackingNumber: z
      .string()
      .trim()
      .max(80, "Tracking number must not exceed 80 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    trackingUrl: z
      .string()
      .trim()
      .max(400, "Tracking URL is too long")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .refine(
        (val) => {
          if (!val) return true;
          try {
            const parsed = new URL(val);
            return (
              parsed.protocol === "https:" || parsed.protocol === "http:"
            );
          } catch {
            return false;
          }
        },
        { message: "Tracking URL must be a valid http(s) link" },
      ),
    estimatedDeliveryDate: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .refine(
        (val) => !val || !Number.isNaN(Date.parse(val)),
        "Estimated delivery date must be a valid date",
      ),
  })
  .strict();

export const createProviderShipmentSchema = z
  .object({
    lengthCm: z.coerce.number().min(1).max(200).default(32),
    breadthCm: z.coerce.number().min(1).max(200).default(26),
    heightCm: z.coerce.number().min(1).max(200).default(6),
    weightKg: z.coerce.number().min(0.1).max(50).default(0.5),
  })
  .strict();

export const adminUpdatePaymentSchema = z
  .object({
    paymentStatus: z.enum(PAYMENT_STATUSES),
    note: z
      .string()
      .trim()
      .max(250, "Note must not exceed 250 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .strict();
