import type { ObjectId } from "mongodb";
import type { HydratedCart } from "@/types/cart";

export const ADDRESS_TYPES = ["Home", "Work", "Other"] as const;
export type AddressType = (typeof ADDRESS_TYPES)[number];

export interface AddressDocument {
  _id: ObjectId;
  userId: ObjectId;
  fullName: string;
  phoneNumber: string;
  pincode: string;
  state: string;
  city: string;
  locality: string;
  houseNumberOrBuilding: string;
  landmark: string | null;
  addressType: AddressType;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedAddress {
  id: string;
  fullName: string;
  phoneNumber: string;
  pincode: string;
  state: string;
  city: string;
  locality: string;
  houseNumberOrBuilding: string;
  landmark: string | null;
  addressType: AddressType;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeAddress(doc: AddressDocument): SerializedAddress {
  return {
    id: doc._id.toHexString(),
    fullName: doc.fullName,
    phoneNumber: doc.phoneNumber,
    pincode: doc.pincode,
    state: doc.state,
    city: doc.city,
    locality: doc.locality,
    houseNumberOrBuilding: doc.houseNumberOrBuilding,
    landmark: doc.landmark ?? null,
    addressType: doc.addressType,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export interface CheckoutPaymentMethodInfo {
  code: "COD";
  label: string;
  enabled: boolean;
  instructions: string;
}

export interface CheckoutSessionData {
  cart: HydratedCart;
  addresses: SerializedAddress[];
  selectedAddressId: string | null;
  paymentMethod: CheckoutPaymentMethodInfo;
  canProceed: boolean;
}

export interface CheckoutValidationResult {
  valid: boolean;
  cart: HydratedCart;
  selectedAddress: SerializedAddress;
  paymentMethod: {
    code: "COD";
    label: string;
    payableAmount: number;
    currency: "INR";
  };
  issues: string[];
  orderPlacementAvailable: boolean;
  phaseBoundaryMessage: string;
}
