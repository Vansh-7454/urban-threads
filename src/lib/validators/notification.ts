import { z } from "zod";

export const customerNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const updateNotificationPreferencesSchema = z
  .object({
    promotionalEmails: z.boolean().optional(),
    newCollectionAlerts: z.boolean().optional(),
    stockAndWishlistAlerts: z.boolean().optional(),
    unsubscribeAllMarketing: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.promotionalEmails !== undefined ||
      data.newCollectionAlerts !== undefined ||
      data.stockAndWishlistAlerts !== undefined ||
      data.unsubscribeAllMarketing !== undefined,
    "Provide at least one communication preference to update.",
  );
