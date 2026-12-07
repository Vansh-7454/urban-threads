import "server-only";
import type { Filter, ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured, isShiprocketConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import { getStoreSettings } from "@/lib/services/admin-settings";
import {
  buildStoreScopedFilter,
  resolveAdminStoreScope,
  resolvePublicStoreScope,
} from "@/lib/services/stores";
import type { SupportTicketDocument } from "@/types/phase11";
import type {
  AdminDashboardOverview,
  DashboardBestSeller,
  DashboardRevenuePoint,
  DashboardStatusSlice,
} from "@/types/admin";
import type { PublicUser, UserDocument } from "@/types/auth";
import type { ProductDocument } from "@/types/catalog";
import {
  serializeAdminOrder,
  type OrderDocument,
  type OrderStatus,
} from "@/types/order";

const REVENUE_DEFINITION =
  "Gross Order Revenue sums totalAmount across all active and delivered orders (strictly excluding CANCELLED orders). Collected COD Revenue reflects orders whose COD payment status has been marked PAID.";

function buildEmptyOverview(lowStockThreshold = 5): AdminDashboardOverview {
  return {
    revenueDefinition: REVENUE_DEFINITION,
    kpis: {
      grossRevenue: 0,
      collectedCodRevenue: 0,
      totalOrders: 0,
      totalProducts: 0,
      activeProducts: 0,
      totalCustomers: 0,
      pendingOrders: 0,
      deliveredOrders: 0,
      cancelledOrders: 0,
      lowStockCount: 0,
      lowStockThreshold,
    },
    revenueTrend: [],
    statusDistribution: [],
    bestSellers: [],
    recentOrders: [],
    recentCustomers: [],
    lowStockProducts: [],
  };
}

/**
 * Computes real-time business metrics, 14-day revenue trends, status breakdown,
 * top best-selling products, recent orders, recent customer registrations, and
 * low-stock alerts directly from MongoDB collections.
 */
export async function getAdminDashboardOverview(
  adminUser?: PublicUser,
): Promise<AdminDashboardOverview> {
  const store = adminUser
    ? await resolveAdminStoreScope(adminUser)
    : await resolvePublicStoreScope();
  const settings = await getStoreSettings(store.slug);
  if (!isMongoConfigured()) {
    return buildEmptyOverview(settings.lowStockThreshold);
  }

  const orderStoreFilter = buildStoreScopedFilter<OrderDocument>(
    store._id,
    store.isPrimary,
  );
  const productStoreFilter = buildStoreScopedFilter<ProductDocument>(
    store._id,
    store.isPrimary,
  );
  const ticketStoreFilter = buildStoreScopedFilter<SupportTicketDocument>(
    store._id,
    store.isPrimary,
  );

  const [ordersCol, productsCol, usersCol, ticketsCol] = await Promise.all([
    getCollection<OrderDocument>(COLLECTIONS.ORDERS),
    getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
    getCollection<UserDocument>(COLLECTIONS.USERS),
    getCollection<SupportTicketDocument>(COLLECTIONS.SUPPORT_TICKETS),
  ]);

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setUTCHours(0, 0, 0, 0);
  fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13);

  const now = new Date();
  const delayedDispatchCutoff = new Date(now.getTime() - 48 * 3600 * 1000);

  const customerScopeFilter: Filter<UserDocument> = store.isPrimary
    ? { role: "customer" }
    : { role: "customer", storeId: store._id };

  const [
    revenueAgg,
    statusAgg,
    trendAgg,
    bestSellerAgg,
    totalProducts,
    activeProducts,
    lowStockCount,
    lowStockDocs,
    totalCustomers,
    recentCustomerDocs,
    recentOrderDocs,
    missingTrackingCount,
    delayedDeliveriesCount,
    openTicketsCount,
    inProgressTicketsCount,
    resolvedTicketsCount,
  ] = await Promise.all([
    ordersCol
      .aggregate<{
        grossRevenue: number;
        collectedCodRevenue: number;
        totalOrders: number;
      }>([
        { $match: orderStoreFilter },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            grossRevenue: {
              $sum: {
                $cond: [
                  { $ne: ["$orderStatus", "CANCELLED"] },
                  "$totalAmount",
                  0,
                ],
              },
            },
            collectedCodRevenue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$orderStatus", "CANCELLED"] },
                      { $eq: ["$paymentStatus", "PAID"] },
                    ],
                  },
                  "$totalAmount",
                  0,
                ],
              },
            },
          },
        },
      ])
      .toArray(),

    ordersCol
      .aggregate<{ _id: OrderStatus; count: number }>([
        { $match: orderStoreFilter },
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
      ])
      .toArray(),

    ordersCol
      .aggregate<{ _id: string; revenue: number; orders: number }>([
        {
          $match: {
            $and: [
              orderStoreFilter,
              {
                createdAt: { $gte: fourteenDaysAgo },
                orderStatus: { $ne: "CANCELLED" },
              },
            ],
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),

    ordersCol
      .aggregate<{
        _id: ObjectId;
        productName: string;
        productSlug: string;
        productImage: string;
        unitsSold: number;
        revenue: number;
      }>([
        {
          $match: {
            $and: [orderStoreFilter, { orderStatus: { $ne: "CANCELLED" } }],
          },
        },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            productName: { $first: "$items.productName" },
            productSlug: { $first: "$items.productSlug" },
            productImage: { $first: "$items.productImage" },
            unitsSold: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.itemSubtotal" },
          },
        },
        { $sort: { unitsSold: -1, revenue: -1 } },
        { $limit: 5 },
      ])
      .toArray(),

    productsCol.countDocuments(productStoreFilter),
    productsCol.countDocuments({
      $and: [productStoreFilter, { isActive: true }],
    } as Filter<ProductDocument>),
    productsCol.countDocuments({
      $and: [
        productStoreFilter,
        { stock: { $lte: settings.lowStockThreshold } },
      ],
    } as Filter<ProductDocument>),
    productsCol
      .find({
        $and: [
          productStoreFilter,
          { stock: { $lte: settings.lowStockThreshold } },
        ],
      } as Filter<ProductDocument>)
      .sort({ stock: 1, updatedAt: -1 })
      .limit(6)
      .toArray(),

    usersCol.countDocuments(customerScopeFilter),
    usersCol
      .find(customerScopeFilter, { projection: { passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray(),

    ordersCol.find(orderStoreFilter).sort({ createdAt: -1 }).limit(6).toArray(),
    ordersCol.countDocuments({
      $and: [
        orderStoreFilter,
        {
          orderStatus: { $in: ["PLACED", "CONFIRMED", "PROCESSING", "PACKED"] },
          "shippingInfo.trackingNumber": null,
        },
      ],
    } as Filter<OrderDocument>),
    ordersCol.countDocuments({
      $and: [
        orderStoreFilter,
        {
          $or: [
            {
              orderStatus: { $nin: ["DELIVERED", "CANCELLED"] },
              "shippingInfo.estimatedDeliveryDate": { $lt: now },
            },
            {
              orderStatus: { $in: ["PLACED", "CONFIRMED", "PROCESSING", "PACKED"] },
              createdAt: { $lt: delayedDispatchCutoff },
            },
          ],
        },
      ],
    } as Filter<OrderDocument>),
    ticketsCol.countDocuments({
      $and: [ticketStoreFilter, { status: "OPEN" }],
    } as Filter<SupportTicketDocument>),
    ticketsCol.countDocuments({
      $and: [ticketStoreFilter, { status: "IN_PROGRESS" }],
    } as Filter<SupportTicketDocument>),
    ticketsCol.countDocuments({
      $and: [ticketStoreFilter, { status: { $in: ["RESOLVED", "CLOSED"] } }],
    } as Filter<SupportTicketDocument>),
  ]);

  const rev = revenueAgg[0] ?? {
    grossRevenue: 0,
    collectedCodRevenue: 0,
    totalOrders: 0,
  };

  const statusMap = new Map<OrderStatus, number>();
  for (const s of statusAgg) {
    statusMap.set(s._id, s.count);
  }

  const pendingOrders =
    (statusMap.get("PLACED") ?? 0) +
    (statusMap.get("CONFIRMED") ?? 0) +
    (statusMap.get("PROCESSING") ?? 0) +
    (statusMap.get("PACKED") ?? 0);
  const deliveredOrders = statusMap.get("DELIVERED") ?? 0;
  const cancelledOrders = statusMap.get("CANCELLED") ?? 0;

  // Build continuous 14-day timeline
  const trendByDate = new Map<string, { revenue: number; orders: number }>();
  for (const pt of trendAgg) {
    trendByDate.set(pt._id, { revenue: pt.revenue, orders: pt.orders });
  }

  const revenueTrend: DashboardRevenuePoint[] = [];
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(fourteenDaysAgo);
    d.setUTCDate(fourteenDaysAgo.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    });
    const entry = trendByDate.get(key) ?? { revenue: 0, orders: 0 };
    revenueTrend.push({
      date: key,
      label,
      revenue: entry.revenue,
      orders: entry.orders,
    });
  }

  const statusDistribution: DashboardStatusSlice[] = statusAgg
    .map((s) => ({ status: s._id, count: s.count }))
    .sort((a, b) => b.count - a.count);

  const bestSellers: DashboardBestSeller[] = bestSellerAgg.map((b) => ({
    productId: b._id.toHexString(),
    productName: b.productName,
    productSlug: b.productSlug,
    productImage: b.productImage,
    unitsSold: b.unitsSold,
    revenue: b.revenue,
  }));

  return {
    revenueDefinition: REVENUE_DEFINITION,
    kpis: {
      grossRevenue: rev.grossRevenue,
      collectedCodRevenue: rev.collectedCodRevenue,
      totalOrders: rev.totalOrders,
      totalProducts,
      activeProducts,
      totalCustomers,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      lowStockCount,
      lowStockThreshold: settings.lowStockThreshold,
    },
    revenueTrend,
    statusDistribution,
    bestSellers,
    recentOrders: recentOrderDocs.map(serializeAdminOrder),
    recentCustomers: recentCustomerDocs.map((u) => ({
      id: u._id.toHexString(),
      firstName: u.firstName,
      lastName: u.lastName,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      isActive: u.isActive,
      totalOrders: 0,
      totalSpent: 0,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    })),
    lowStockProducts: lowStockDocs.map((p) => ({
      id: p._id.toHexString(),
      name: p.name,
      sku: p.sku,
      image: p.images[0]?.url ?? p.thumbnail,
      stock: p.stock,
      isActive: p.isActive,
    })),
    shippingSummary: {
      pendingShipmentsCount: pendingOrders,
      inTransitCount:
        (statusMap.get("SHIPPED") ?? 0) +
        (statusMap.get("OUT_FOR_DELIVERY") ?? 0),
      deliveredCount: deliveredOrders,
      missingTrackingCount,
      delayedDeliveriesCount,
      providerConfigured: isShiprocketConfigured(),
      providerName: isShiprocketConfigured()
        ? "Shiprocket"
        : "Manual Courier",
    },
    supportSummary: {
      openTicketsCount,
      inProgressTicketsCount,
      unresolvedTicketsCount: openTicketsCount + inProgressTicketsCount,
      resolvedTicketsCount,
    },
  };
}
