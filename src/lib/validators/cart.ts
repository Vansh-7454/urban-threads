import { z } from "zod";

export const MAX_CART_LINE_QUANTITY = 20;
export const MAX_CART_LINES = 50;
export const MAX_WISHLIST_ITEMS = 100;

const productIdentifierSchema = z
  .string()
  .trim()
  .min(1, "Product identifier is required")
  .max(120, "Invalid product identifier");

const productSlugOptionalSchema = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid product slug")
  .optional();

const selectedSizeSchema = z
  .string()
  .trim()
  .min(1, "Please select a size")
  .max(30, "Invalid size selection");

const selectedColorSchema = z
  .string()
  .trim()
  .min(1, "Please select a colour")
  .max(50, "Invalid colour selection");

export const cartItemIdParamSchema = z
  .string()
  .trim()
  .min(1, "Cart item identifier is required")
  .max(160, "Invalid cart item identifier");

export const addToCartSchema = z
  .object({
    productId: productIdentifierSchema,
    productSlug: productSlugOptionalSchema,
    variantId: z.string().trim().max(160).optional(),
    selectedSize: selectedSizeSchema,
    selectedColor: selectedColorSchema,
    quantity: z
      .number()
      .int("Quantity must be a whole number")
      .min(1, "Quantity must be at least 1")
      .max(
        MAX_CART_LINE_QUANTITY,
        `Maximum ${MAX_CART_LINE_QUANTITY} units allowed per item`,
      )
      .default(1),
    store: z.string().trim().max(64).optional(),
  })
  .strict();

export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemQuantitySchema = z
  .object({
    quantity: z
      .number()
      .int("Quantity must be a whole number")
      .min(1, "Quantity must be at least 1")
      .max(
        MAX_CART_LINE_QUANTITY,
        `Maximum ${MAX_CART_LINE_QUANTITY} units allowed per item`,
      ),
  })
  .strict();

export type UpdateCartItemQuantityInput = z.infer<
  typeof updateCartItemQuantitySchema
>;

export const guestCartItemInputSchema = z
  .object({
    productId: productIdentifierSchema,
    productSlug: productSlugOptionalSchema,
    variantId: z.string().trim().max(160).optional(),
    selectedSize: selectedSizeSchema,
    selectedColor: selectedColorSchema,
    quantity: z.number().int().min(1).max(MAX_CART_LINE_QUANTITY),
    priceAtAdd: z.number().nonnegative().optional(),
  })
  .strict();

export type GuestCartItemInput = z.infer<typeof guestCartItemInputSchema>;

export const mergeCartSchema = z
  .object({
    items: z.array(guestCartItemInputSchema).max(MAX_CART_LINES),
  })
  .strict();

export const validateGuestCartSchema = z
  .object({
    items: z.array(guestCartItemInputSchema).max(MAX_CART_LINES),
  })
  .strict();

export const wishlistProductInputSchema = z
  .object({
    productId: productIdentifierSchema,
    productSlug: productSlugOptionalSchema,
  })
  .strict();

export const mergeWishlistSchema = z
  .object({
    items: z.array(wishlistProductInputSchema).max(MAX_WISHLIST_ITEMS),
  })
  .strict();
