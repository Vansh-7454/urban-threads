import type { ObjectId } from "mongodb";
import type { CartItem, Product } from "@/types/storefront";

/**
 * MongoDB subdocument stored inside `carts.items`.
 * Note: Product prices are NEVER trusted from stored cart items or client payloads;
 * `priceAtAdd` is recorded solely to notify the shopper if the live MongoDB catalog
 * price has changed since they placed the item in their bag.
 */
export interface CartItemDocument {
  itemId: string;
  productId: ObjectId;
  variantId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  selectedColor: string;
  selectedColorHex: string;
  selectedSize: string;
  quantity: number;
  priceAtAdd: number;
  addedAt: Date;
}

/**
 * MongoDB document for the `carts` collection (one active cart per `userId`).
 */
export interface CartDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  userId: ObjectId;
  items: CartItemDocument[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * MongoDB document for the `wishlists` collection (one wishlist per `userId`).
 */
export interface WishlistDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  userId: ObjectId;
  productIds: ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export type CartNoticeType =
  | "price_changed"
  | "quantity_adjusted"
  | "item_unavailable";

export interface CartNotice {
  type: CartNoticeType;
  message: string;
  productSlug?: string;
}

/**
 * Authoritative server-calculated shopping bag summary using configured store rules.
 */
export interface CartSummary {
  itemCount: number;
  mrpTotal: number;
  discountTotal: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  amountToFreeShipping: number;
  total: number;
  currency: "INR";
}

export interface HydratedCart {
  items: CartItem[];
  summary: CartSummary;
  notices: CartNotice[];
  updatedAt: string | null;
}

export interface HydratedWishlist {
  productIds: string[];
  products: Product[];
  updatedAt: string | null;
}
