export interface PricingLineItem {
  unitPrice: number;
  quantity: number;
}

export interface DiscountComputationInput {
  items: PricingLineItem[];
  shippingCharge: number;
  freeShippingThreshold: number;
  couponDiscountAmount?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyRupeePerPoint?: number;
}

export interface OrderPricingBreakdown {
  subtotal: number;
  couponDiscount: number;
  loyaltyDiscount: number;
  shippingFee: number;
  totalAmount: number;
}

/**
 * Pure deterministic server-side order pricing calculation shared across
 * checkout, cart preview, and automated unit tests.
 */
export function computeOrderPricingBreakdown(
  input: DiscountComputationInput,
): OrderPricingBreakdown {
  const subtotal = Math.max(
    0,
    input.items.reduce((sum, item) => {
      const price = Math.max(0, Math.round(item.unitPrice));
      const qty = Math.max(0, Math.floor(item.quantity));
      return sum + price * qty;
    }, 0),
  );

  const rawCoupon = Math.max(0, Math.round(input.couponDiscountAmount ?? 0));
  const couponDiscount = Math.min(subtotal, rawCoupon);

  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  const pts = Math.max(0, Math.floor(input.loyaltyPointsRedeemed ?? 0));
  const rate = Math.max(0, input.loyaltyRupeePerPoint ?? 1);
  const loyaltyDiscount = Math.min(afterCoupon, Math.round(pts * rate));

  const discountedSubtotal = Math.max(0, afterCoupon - loyaltyDiscount);
  const shippingFee =
    subtotal === 0
      ? 0
      : discountedSubtotal >= input.freeShippingThreshold
        ? 0
        : Math.max(0, Math.round(input.shippingCharge));

  return {
    subtotal,
    couponDiscount,
    loyaltyDiscount,
    shippingFee,
    totalAmount: discountedSubtotal + shippingFee,
  };
}
