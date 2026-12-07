import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { deleteAllUserSessions } from "@/lib/auth";
import { getCollection } from "@/lib/mongodb";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import {
  buildStoreScopedFilter,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  adminCustomersQuerySchema,
  adminToggleCustomerStatusSchema,
} from "@/lib/validators/admin";
import { escapeRegex } from "@/lib/validators/catalog";
import type { AddressDocument } from "@/types/address";
import type { AdminCustomerDetail, AdminCustomerRow } from "@/types/admin";
import type { PublicUser, UserDocument } from "@/types/auth";
import { serializeAdminOrder, type OrderDocument } from "@/types/order";

export async function listAdminCustomers(
  rawQuery: unknown = {},
  adminUser?: PublicUser,
): Promise<{
  customers: AdminCustomerRow[];
  summary: {
    totalCustomers: number;
    activeCustomers: number;
    inactiveCustomers: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  if (!isMongoConfigured()) {
    return {
      customers: [],
      summary: { totalCustomers: 0, activeCustomers: 0, inactiveCustomers: 0 },
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  const sanitized = sanitizeNoSqlPayload(rawQuery);
  const parsed = adminCustomersQuerySchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid customer query parameters.",
      400,
      formatZodErrors(parsed.error),
    );
  }
  const query = parsed.data;

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const orderStoreFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const [usersCol, ordersCol] = await Promise.all([
    getCollection<UserDocument>(COLLECTIONS.USERS),
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
  ]);

  let tenantUserIds: ObjectId[] | null = null;
  if (!store.isPrimary) {
    const distinctIds = await ordersCol.distinct("userId", orderStoreFilter);
    tenantUserIds = distinctIds.filter((id): id is ObjectId => id instanceof ObjectId);
  }

  const baseCustomerScope: Filter<UserDocument> = store.isPrimary
    ? { role: "customer" }
    : {
        role: "customer",
        $or: [
          { storeId: store._id },
          ...(tenantUserIds && tenantUserIds.length > 0
            ? [{ _id: { $in: tenantUserIds } }]
            : []),
        ],
      };

  const filter: Filter<UserDocument> = { $and: [baseCustomerScope] };

  if (query.status === "active") {
    filter.isActive = true;
  } else if (query.status === "inactive") {
    filter.isActive = false;
  }

  if (query.search && query.search.length > 0) {
    const safeRegex = new RegExp(escapeRegex(query.search), "i");
    filter.$and!.push({
      $or: [
        { fullName: safeRegex },
        { email: safeRegex },
        { phone: safeRegex },
      ],
    });
  }

  const [
    filteredTotal,
    userDocs,
    totalCustomers,
    activeCustomers,
    inactiveCustomers,
  ] = await Promise.all([
    usersCol.countDocuments(filter),
    usersCol
      .find(filter, { projection: { passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    usersCol.countDocuments(baseCustomerScope),
    usersCol.countDocuments({ $and: [baseCustomerScope, { isActive: true }] }),
    usersCol.countDocuments({ $and: [baseCustomerScope, { isActive: false }] }),
  ]);

  const userIds = userDocs.map((u) => u._id);
  const orderAgg =
    userIds.length > 0
      ? await ordersCol
          .aggregate<{
            _id: ObjectId;
            totalOrders: number;
            totalSpent: number;
          }>([
            {
              $match: {
                $and: [orderStoreFilter, { userId: { $in: userIds } }],
              },
            },
            {
              $group: {
                _id: "$userId",
                totalOrders: { $sum: 1 },
                totalSpent: {
                  $sum: {
                    $cond: [
                      { $ne: ["$orderStatus", "CANCELLED"] },
                      "$totalAmount",
                      0,
                    ],
                  },
                },
              },
            },
          ])
          .toArray()
      : [];

  const statsByUserId = new Map<
    string,
    { totalOrders: number; totalSpent: number }
  >();
  for (const row of orderAgg) {
    statsByUserId.set(row._id.toHexString(), {
      totalOrders: row.totalOrders,
      totalSpent: row.totalSpent,
    });
  }

  const customers: AdminCustomerRow[] = userDocs.map((u) => {
    const id = u._id.toHexString();
    const st = statsByUserId.get(id) ?? { totalOrders: 0, totalSpent: 0 };
    return {
      id,
      firstName: u.firstName,
      lastName: u.lastName,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      isActive: u.isActive,
      totalOrders: st.totalOrders,
      totalSpent: st.totalSpent,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    };
  });

  return {
    customers,
    summary: {
      totalCustomers,
      activeCustomers,
      inactiveCustomers,
    },
    pagination: {
      page: query.page,
      limit: query.limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / query.limit)),
    },
  };
}

export async function getAdminCustomerDetail(
  rawCustomerId: string,
  adminUser?: PublicUser,
): Promise<AdminCustomerDetail> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const idParsed = objectIdSchema.safeParse(rawCustomerId.trim());
  if (!idParsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid customer ID.", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const orderStoreFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );

  const customerId = new ObjectId(idParsed.data);
  const [usersCol, ordersCol, addressesCol] = await Promise.all([
    getCollection<UserDocument>(COLLECTIONS.USERS),
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
    getCollection<AddressDocument>(COLLECTIONS.ADDRESSES),
  ]);

  const user = await usersCol.findOne(
    { _id: customerId, role: "customer" },
    { projection: { passwordHash: 0 } },
  );

  if (!user) {
    throw new ServiceError("NOT_FOUND", "Customer not found.", 404);
  }

  const [orderDocs, addressDocs] = await Promise.all([
    ordersCol
      .find({ $and: [orderStoreFilter, { userId: customerId }] })
      .sort({ createdAt: -1 })
      .toArray(),
    addressesCol
      .find({ userId: customerId })
      .sort({ isDefault: -1, updatedAt: -1 })
      .toArray(),
  ]);

  if (
    !store.isPrimary &&
    orderDocs.length === 0 &&
    (!user.storeId || !user.storeId.equals(store._id))
  ) {
    throw new ServiceError("NOT_FOUND", "Customer not found.", 404);
  }

  const totalSpent = orderDocs.reduce(
    (sum, ord) =>
      ord.orderStatus !== "CANCELLED" ? sum + ord.totalAmount : sum,
    0,
  );

  return {
    id: user._id.toHexString(),
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    isActive: user.isActive,
    totalOrders: orderDocs.length,
    totalSpent,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    orders: orderDocs.map(serializeAdminOrder),
    savedAddresses: addressDocs.map((a) => ({
      id: a._id.toHexString(),
      fullName: a.fullName,
      phoneNumber: a.phoneNumber,
      pincode: a.pincode,
      state: a.state,
      city: a.city,
      locality: a.locality,
      houseNumberOrBuilding: a.houseNumberOrBuilding,
      landmark: a.landmark,
      addressType: a.addressType,
      isDefault: a.isDefault,
    })),
  };
}

/**
 * Activates or deactivates a customer account. Deactivating an account
 * immediately revokes all active database sessions for that customer.
 */
export async function toggleAdminCustomerStatus(
  rawCustomerId: string,
  rawInput: unknown,
  adminUser?: PublicUser,
): Promise<{ id: string; isActive: boolean }> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is not configured.", 503);
  }

  const idParsed = objectIdSchema.safeParse(rawCustomerId.trim());
  if (!idParsed.success) {
    throw new ServiceError("BAD_REQUEST", "Invalid customer ID.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = adminToggleCustomerStatusSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid status value.", 400);
  }

  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const customerId = new ObjectId(idParsed.data);
  const usersCol = await getCollection<UserDocument>(COLLECTIONS.USERS);

  if (!store.isPrimary) {
    throw new ServiceError(
      "FORBIDDEN",
      "Only flagship or platform administrators can suspend shared customer accounts.",
      403,
    );
  }

  const updated = await usersCol.findOneAndUpdate(
    { _id: customerId, role: "customer" },
    {
      $set: {
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: { _id: 1, email: 1, isActive: 1 } },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Customer not found.", 404);
  }

  if (!updated.isActive) {
    await deleteAllUserSessions(customerId);
  }

  if (adminUser) {
    await recordAuditLog({
      storeId: store._id,
      storeName: store.name,
      actor: adminUser,
      action: "USER_UPDATED",
      resourceType: "user",
      resourceId: updated._id.toHexString(),
      summary: `${updated.isActive ? "Reactivated" : "Deactivated"} customer account ${updated.email}`,
      metadata: { isActive: updated.isActive },
    });
  }

  return {
    id: updated._id.toHexString(),
    isActive: updated.isActive,
  };
}
