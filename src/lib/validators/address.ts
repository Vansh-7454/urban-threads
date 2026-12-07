import { z } from "zod";
import {
  indianPhoneSchema,
  indianPincodeSchema,
  objectIdSchema,
} from "@/lib/validation";
import { ADDRESS_TYPES } from "@/types/address";

export const MAX_ADDRESSES_PER_CUSTOMER = 15;

export const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export const addressInputSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter the recipient's full name")
      .max(80, "Full name must not exceed 80 characters")
      .regex(/^[a-zA-Z\s'.-]+$/, "Please enter a valid recipient name"),
    phoneNumber: indianPhoneSchema,
    pincode: indianPincodeSchema,
    state: z
      .string()
      .trim()
      .min(2, "Please select or enter your state")
      .max(80, "State name is too long")
      .regex(/^[a-zA-Z\s&().-]+$/, "Please enter a valid Indian state"),
    city: z
      .string()
      .trim()
      .min(2, "Please enter your city or district")
      .max(80, "City name must not exceed 80 characters"),
    locality: z
      .string()
      .trim()
      .min(2, "Please enter your locality, sector, or area")
      .max(120, "Locality must not exceed 120 characters"),
    houseNumberOrBuilding: z
      .string()
      .trim()
      .min(2, "Please enter house/flat number and building or street")
      .max(140, "Address line must not exceed 140 characters"),
    landmark: z
      .string()
      .trim()
      .max(140, "Landmark must not exceed 140 characters")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    addressType: z.enum(ADDRESS_TYPES, {
      errorMap: () => ({
        message: "Address type must be Home, Work, or Other",
      }),
    }),
    isDefault: z.boolean().optional().default(false),
  })
  .strict();

export type AddressInput = z.infer<typeof addressInputSchema>;

export const checkoutValidateSchema = z
  .object({
    addressId: objectIdSchema,
    paymentMethod: z.literal("COD", {
      errorMap: () => ({
        message: "Only Cash on Delivery (COD) is available in this phase",
      }),
    }),
  })
  .strict();

export type CheckoutValidateInput = z.infer<typeof checkoutValidateSchema>;
