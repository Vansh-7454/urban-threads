import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensureAddressIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { ServiceError } from "@/lib/services/errors";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  addressInputSchema,
  MAX_ADDRESSES_PER_CUSTOMER,
} from "@/lib/validators/address";
import {
  serializeAddress,
  type AddressDocument,
  type SerializedAddress,
} from "@/types/address";

function parsePayload<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawInput: unknown,
): z.output<TSchema> {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Please check the address fields.";
    throw new ServiceError("VALIDATION_ERROR", firstIssue, 400, formatted);
  }
  return parsed.data;
}

function parseUserObjectId(authenticatedUserId: string): ObjectId {
  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }
  return new ObjectId(authenticatedUserId);
}

function parseAddressObjectId(rawAddressId: string): ObjectId {
  const parsed = objectIdSchema.safeParse(rawAddressId.trim());
  if (!parsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid address identifier.", 400);
  }
  return new ObjectId(parsed.data);
}

async function assertAddressDbReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Address management requires MongoDB configuration. Please set MONGODB_URI in your environment.",
      503,
    );
  }
  await ensureAddressIndexes();
}

/**
 * Lists all saved delivery addresses belonging to the authenticated customer,
 * ordered with the default address first.
 */
export async function listCustomerAddresses(
  authenticatedUserId: string,
): Promise<SerializedAddress[]> {
  const userId = parseUserObjectId(authenticatedUserId);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const docs = await addressesCol
    .find({ userId })
    .sort({ isDefault: -1, updatedAt: -1 })
    .toArray();

  return docs.map(serializeAddress);
}

/**
 * Safe Server Component helper that returns `[]` if MongoDB is unconfigured
 * instead of throwing during page rendering.
 */
export async function listCustomerAddressesSafe(
  authenticatedUserId: string,
): Promise<SerializedAddress[]> {
  if (!isMongoConfigured()) return [];
  try {
    return await listCustomerAddresses(authenticatedUserId);
  } catch (error) {
    console.error("[Addresses] Failed to load customer addresses:", error);
    return [];
  }
}

/**
 * Retrieves a single address strictly owned by `authenticatedUserId`.
 */
export async function getCustomerAddressById(
  authenticatedUserId: string,
  rawAddressId: string,
): Promise<SerializedAddress> {
  const userId = parseUserObjectId(authenticatedUserId);
  const addressId = parseAddressObjectId(rawAddressId);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const doc = await addressesCol.findOne({ _id: addressId, userId });

  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Delivery address not found.", 404);
  }

  return serializeAddress(doc);
}

/**
 * Creates a new delivery address for `authenticatedUserId`.
 * Automatically marks the customer's first address as default, and clears any
 * previous default before inserting a new default address.
 */
export async function createCustomerAddress(
  authenticatedUserId: string,
  rawInput: unknown,
): Promise<SerializedAddress> {
  const userId = parseUserObjectId(authenticatedUserId);
  const data = parsePayload(addressInputSchema, rawInput);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const existingCount = await addressesCol.countDocuments({ userId });

  if (existingCount >= MAX_ADDRESSES_PER_CUSTOMER) {
    throw new ServiceError(
      "BAD_REQUEST",
      `You can save up to ${MAX_ADDRESSES_PER_CUSTOMER} delivery addresses.`,
      400,
    );
  }

  const shouldBeDefault = existingCount === 0 ? true : Boolean(data.isDefault);
  const now = new Date();

  if (shouldBeDefault && existingCount > 0) {
    await addressesCol.updateMany(
      { userId, isDefault: true },
      { $set: { isDefault: false, updatedAt: now } },
    );
  }

  const doc: AddressDocument = {
    _id: new ObjectId(),
    userId,
    fullName: data.fullName,
    phoneNumber: data.phoneNumber,
    pincode: data.pincode,
    state: data.state,
    city: data.city,
    locality: data.locality,
    houseNumberOrBuilding: data.houseNumberOrBuilding,
    landmark: data.landmark,
    addressType: data.addressType,
    isDefault: shouldBeDefault,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await addressesCol.insertOne(doc);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      // Concurrent default race fallback: clear existing defaults and retry once
      await addressesCol.updateMany(
        { userId, isDefault: true },
        { $set: { isDefault: false, updatedAt: now } },
      );
      await addressesCol.insertOne(doc);
    } else {
      throw error;
    }
  }

  return serializeAddress(doc);
}

/**
 * Updates an existing address strictly owned by `authenticatedUserId`,
 * maintaining the single-default invariant.
 */
export async function updateCustomerAddress(
  authenticatedUserId: string,
  rawAddressId: string,
  rawInput: unknown,
): Promise<SerializedAddress> {
  const userId = parseUserObjectId(authenticatedUserId);
  const addressId = parseAddressObjectId(rawAddressId);
  const data = parsePayload(addressInputSchema, rawInput);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const existing = await addressesCol.findOne({ _id: addressId, userId });

  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Delivery address not found.", 404);
  }

  const totalCount = await addressesCol.countDocuments({ userId });
  const now = new Date();

  let nextIsDefault = Boolean(data.isDefault);
  if (totalCount <= 1) {
    nextIsDefault = true;
  }

  if (nextIsDefault) {
    await addressesCol.updateMany(
      { userId, _id: { $ne: addressId }, isDefault: true },
      { $set: { isDefault: false, updatedAt: now } },
    );
  }

  const updated = await addressesCol.findOneAndUpdate(
    { _id: addressId, userId },
    {
      $set: {
        fullName: data.fullName,
        phoneNumber: data.phoneNumber,
        pincode: data.pincode,
        state: data.state,
        city: data.city,
        locality: data.locality,
        houseNumberOrBuilding: data.houseNumberOrBuilding,
        landmark: data.landmark,
        addressType: data.addressType,
        isDefault: nextIsDefault,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Delivery address not found.", 404);
  }

  // If the customer unchecked default on their previously default address and other
  // addresses exist, promote the most recent remaining address to default.
  if (existing.isDefault && !nextIsDefault && totalCount > 1) {
    const fallback = await addressesCol.findOne(
      { userId, _id: { $ne: addressId } },
      { sort: { updatedAt: -1 } },
    );
    if (fallback) {
      await addressesCol.updateOne(
        { _id: fallback._id, userId },
        { $set: { isDefault: true, updatedAt: now } },
      );
    }
  }

  return serializeAddress(updated);
}

/**
 * Deletes an address strictly owned by `authenticatedUserId`. If the deleted
 * address was the default, promotes the most recent remaining address.
 */
export async function deleteCustomerAddress(
  authenticatedUserId: string,
  rawAddressId: string,
): Promise<{ deletedId: string; addresses: SerializedAddress[] }> {
  const userId = parseUserObjectId(authenticatedUserId);
  const addressId = parseAddressObjectId(rawAddressId);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const deleted = await addressesCol.findOneAndDelete({
    _id: addressId,
    userId,
  });

  if (!deleted) {
    throw new ServiceError("NOT_FOUND", "Delivery address not found.", 404);
  }

  if (deleted.isDefault) {
    const nextCandidate = await addressesCol.findOne(
      { userId },
      { sort: { updatedAt: -1 } },
    );
    if (nextCandidate) {
      await addressesCol.updateOne(
        { _id: nextCandidate._id, userId },
        { $set: { isDefault: true, updatedAt: new Date() } },
      );
    }
  }

  const remaining = await listCustomerAddresses(authenticatedUserId);
  return {
    deletedId: addressId.toHexString(),
    addresses: remaining,
  };
}

/**
 * Marks a specific customer-owned address as the sole default delivery address.
 */
export async function setDefaultCustomerAddress(
  authenticatedUserId: string,
  rawAddressId: string,
): Promise<SerializedAddress[]> {
  const userId = parseUserObjectId(authenticatedUserId);
  const addressId = parseAddressObjectId(rawAddressId);
  await assertAddressDbReady();

  const addressesCol = await getCollection<AddressDocument>(
    COLLECTIONS.ADDRESSES,
  );
  const target = await addressesCol.findOne({ _id: addressId, userId });

  if (!target) {
    throw new ServiceError("NOT_FOUND", "Delivery address not found.", 404);
  }

  const now = new Date();
  await addressesCol.updateMany(
    { userId, _id: { $ne: addressId }, isDefault: true },
    { $set: { isDefault: false, updatedAt: now } },
  );

  await addressesCol.updateOne(
    { _id: addressId, userId },
    { $set: { isDefault: true, updatedAt: now } },
  );

  return listCustomerAddresses(authenticatedUserId);
}
