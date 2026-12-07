import "server-only";
import { SITE_CONFIG } from "@/config/site";
import {
  getCustomerAddressById,
  listCustomerAddresses,
} from "@/lib/services/addresses";
import { getCustomerCart } from "@/lib/services/cart";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  addressInputSchema,
  checkoutValidateSchema,
} from "@/lib/validators/address";
import type {
  CheckoutPaymentMethodInfo,
  CheckoutSessionData,
  CheckoutValidationResult,
} from "@/types/address";

function getCodPaymentMethodInfo(): CheckoutPaymentMethodInfo {
  return {
    code: "COD",
    label: "Cash on Delivery (COD)",
    enabled: SITE_CONFIG.payment.codEnabled,
    instructions:
      "Pay the courier partner upon delivery across India. No advance online payment is required.",
  };
}

/**
 * Retrieves the authenticated customer's server-validated cart (with live
 * MongoDB prices, stock checks, and totals) alongside their saved delivery
 * addresses and default selection.
 */
export async function getCheckoutSessionData(
  authenticatedUserId: string,
  storeSlugOrId?: string | null,
): Promise<CheckoutSessionData> {
  const [cart, addresses] = await Promise.all([
    getCustomerCart(authenticatedUserId, [], storeSlugOrId),
    listCustomerAddresses(authenticatedUserId),
  ]);

  const defaultAddr =
    addresses.find((addr) => addr.isDefault) ?? addresses[0] ?? null;
  const paymentMethod = getCodPaymentMethodInfo();

  return {
    cart,
    addresses,
    selectedAddressId: defaultAddr ? defaultAddr.id : null,
    paymentMethod,
    canProceed:
      cart.items.length > 0 && defaultAddr !== null && paymentMethod.enabled,
  };
}

/**
 * Validates the customer's cart, live product/variant availability, stock,
 * server-recalculated totals, and ownership + completeness of the selected
 * delivery address.
 *
 * Phase 6 Boundary: Does NOT create an order, deduct stock, or clear the cart.
 */
export async function validateCheckoutSubmission(
  authenticatedUserId: string,
  rawInput: unknown,
  storeSlugOrId?: string | null,
): Promise<CheckoutValidationResult> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = checkoutValidateSchema.safeParse(sanitized);

  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ??
      "Please select a valid delivery address and payment method.";
    throw new ServiceError("VALIDATION_ERROR", firstIssue, 400, formatted);
  }

  if (!SITE_CONFIG.payment.codEnabled) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Cash on Delivery is currently unavailable.",
      400,
    );
  }

  // 1. Verify address ownership and re-validate all required address fields
  const selectedAddress = await getCustomerAddressById(
    authenticatedUserId,
    parsed.data.addressId,
  );

  const addressFieldCheck = addressInputSchema.safeParse({
    fullName: selectedAddress.fullName,
    phoneNumber: selectedAddress.phoneNumber,
    pincode: selectedAddress.pincode,
    state: selectedAddress.state,
    city: selectedAddress.city,
    locality: selectedAddress.locality,
    houseNumberOrBuilding: selectedAddress.houseNumberOrBuilding,
    landmark: selectedAddress.landmark,
    addressType: selectedAddress.addressType,
    isDefault: selectedAddress.isDefault,
  });

  if (!addressFieldCheck.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "The selected delivery address is incomplete or invalid. Please edit your address before continuing.",
      400,
      formatZodErrors(addressFieldCheck.error),
    );
  }

  // 2. Re-fetch and revalidate cart against live MongoDB products, variants, prices, and stock
  const cart = await getCustomerCart(authenticatedUserId, [], storeSlugOrId);

  if (cart.items.length === 0) {
    const reason =
      cart.notices[0]?.message ??
      "Your shopping bag is empty or its items are no longer available.";
    throw new ServiceError("BAD_REQUEST", reason, 400);
  }

  const issues = cart.notices.map((notice) => notice.message);
  const hasCartAdjustments = issues.length > 0;

  return {
    valid: !hasCartAdjustments,
    cart,
    selectedAddress,
    paymentMethod: {
      code: "COD",
      label: "Cash on Delivery (COD)",
      payableAmount: cart.summary.total,
      currency: "INR",
    },
    issues,
    orderPlacementAvailable: SITE_CONFIG.payment.codEnabled && !hasCartAdjustments,
    phaseBoundaryMessage: hasCartAdjustments
      ? "Some items or prices in your bag were updated based on live stock and catalog pricing. Please review your updated order summary before placing your order."
      : "Delivery address, live stock, and Cash on Delivery totals verified.",
  };
}
