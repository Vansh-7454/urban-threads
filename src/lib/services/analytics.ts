import "server-only";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import { getStoreSettings } from "@/lib/services/admin-settings";
import type { InventoryLogDocument } from "@/types/admin";
import type { UserDocument } from "@/types/auth";
import type { CategoryDocument, ProductDocument } from "@/types/catalog";
import type { OrderDocument, OrderStatus } from "@/types/order";
import type {
  AdminSalesAnalyticsReport,
  AnalyticsPeriod,
} from "@/types/phase11";

const IST_TIMEZONE = "Asia/Kolkata";

function computePeriodRange(period: AnalyticsPeriod): {
  rangeStart: Date;
  rangeEnd: Date;
  periodLabel: string;
  dateFormat: string;
} {
  const rangeEnd = new Date();
  const rangeStart = new Date(rangeEnd);

  switch (period) {
    case "daily":
      rangeStart.setDate(rangeStart.getDate() - 13);
      rangeStart.setHours(0, 0, 0, 0);
      return {
        rangeStart,
        rangeEnd,
        periodLabel: "Last 14 Days (Daily)",
        dateFormat: "%Y-%m-%d",
      };
    case "weekly":
      rangeStart.setDate(rangeStart.getDate() - 7 * 11);
      rangeStart.setHours(0, 0, 0, 0);
      return {
        rangeStart,
        rangeEnd,
        periodLabel: "Last 12 Weeks (Weekly)",
        dateFormat: "%G-W%V",
      };
    case "monthly":
      rangeStart.setMonth(rangeStart.getMonth() - 11, 1);
      rangeStart.setHours(0, 0, 0, 0);
      return {
        rangeStart,
        rangeEnd,
        periodLabel: "Last 12 Months (Monthly)",
        dateFormat: "%Y-%m",
      };
    case "yearly":
      rangeStart.setFullYear(rangeStart.getFullYear() - 4, 0, 1);
      rangeStart.setHours(0, 0, 0, 0);
      return {
        rangeStart,
        rangeEnd,
        periodLabel: "Last 5 Years (Yearly)",
        dateFormat: "%Y",
      };
  }
}

export async function getAdminSalesAnalytics(
  period: AnalyticsPeriod,
): Promise<AdminSalesAnalyticsReport> {
  const { rangeStart, rangeEnd, periodLabel, dateFormat } =
    computePeriodRange(period);

  if (!isMongoConfigured()) {
    return {
      period,
      periodLabel,
      rangeStart: rangeStart.toISOString(),
      rangeEnd: rangeEnd.toISOString(),
      summary: {
        grossRevenue: 0,
        collectedCodRevenue: 0,
        totalOrders: 0,
        activeAndDeliveredOrders: 0,
        cancelledOrders: 0,
        averageOrderValue: 0,
        totalDiscountGiven: 0,
        unitsSold: 0,
      },
      timeSeries: [],
      productPerformance: [],
      categoryPerformance: [],
      customerTrends: {
        totalCustomers: 0,
        newCustomersInRange: 0,
        activeOrderingCustomersInRange: 0,
        repeatCustomersAllTime: 0,
        repeatPurchaseRatePct: 0,
      },
      orderStatusBreakdown: [],
      stockMovementsSummary: {
        manualAdjustmentsInRange: 0,
        netManualStockDelta: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      },
    };
  }

  const [ordersCol, productsCol, categoriesCol, usersCol, invLogsCol, settings] =
    await Promise.all([
      getCollection<OrderDocument>(COLLECTIONS.ORDERS),
      getCollection<ProductDocument>(COLLECTIONS.PRODUCTS),
      getCollection<CategoryDocument>(COLLECTIONS.CATEGORIES),
      getCollection<UserDocument>(COLLECTIONS.USERS),
      getCollection<InventoryLogDocument>(COLLECTIONS.INVENTORY_LOGS),
      getStoreSettings(),
    ]);

  const dateFilter = { createdAt: { $gte: rangeStart, $lte: rangeEnd } };
  const nonCancelledDateFilter = {
    createdAt: { $gte: rangeStart, $lte: rangeEnd },
    orderStatus: { $ne: "CANCELLED" as OrderStatus },
  };

  interface SummaryAggRow {
    _id: null;
    grossRevenue: number;
    collectedCodRevenue: number;
    activeAndDeliveredOrders: number;
    totalDiscountGiven: number;
    unitsSold: number;
  }

  interface TimeBucketRow {
    _id: string;
    revenue: number;
    orders: number;
  }

  interface ProductPerfRow {
    _id: string;
    productName: string;
    productSlug: string;
    productImage: string;
    unitsSold: number;
    revenue: number;
  }

  interface StatusCountRow {
    _id: OrderStatus;
    count: number;
  }

  interface StockDeltaRow {
    _id: null;
    adjustments: number;
    netDelta: number;
  }

  const [
    summaryRows,
    totalOrdersInRange,
    cancelledOrdersInRange,
    timeSeriesRows,
    productPerfRows,
    statusBreakdownRows,
    allCategories,
    allProducts,
    totalCustomers,
    newCustomersInRange,
    distinctBuyersInRange,
    repeatCustomersRows,
    stockDeltaRows,
    lowStockCount,
    outOfStockCount,
  ] = await Promise.all([
    ordersCol
      .aggregate<SummaryAggRow>([
        { $match: nonCancelledDateFilter },
        {
          $project: {
            totalAmount: 1,
            discount: 1,
            paymentStatus: 1,
            itemUnits: { $sum: "$items.quantity" },
          },
        },
        {
          $group: {
            _id: null,
            grossRevenue: { $sum: "$totalAmount" },
            collectedCodRevenue: {
              $sum: {
                $cond: [{ $eq: ["$paymentStatus", "PAID"] }, "$totalAmount", 0],
              },
            },
            activeAndDeliveredOrders: { $sum: 1 },
            totalDiscountGiven: { $sum: "$discount" },
            unitsSold: { $sum: "$itemUnits" },
          },
        },
      ])
      .toArray(),
    ordersCol.countDocuments(dateFilter),
    ordersCol.countDocuments({ ...dateFilter, orderStatus: "CANCELLED" }),
    ordersCol
      .aggregate<TimeBucketRow>([
        { $match: nonCancelledDateFilter },
        {
          $group: {
            _id: {
              $dateToString: {
                format: dateFormat,
                date: "$createdAt",
                timezone: IST_TIMEZONE,
              },
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    ordersCol
      .aggregate<ProductPerfRow>([
        { $match: nonCancelledDateFilter },
        { $unwind: "$items" },
        {
          $group: {
            _id: { $toString: "$items.productId" },
            productName: { $first: "$items.productName" },
            productSlug: { $first: "$items.productSlug" },
            productImage: { $first: "$items.productImage" },
            unitsSold: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.itemSubtotal" },
          },
        },
        { $sort: { revenue: -1, unitsSold: -1 } },
        { $limit: 12 },
      ])
      .toArray(),
    ordersCol
      .aggregate<StatusCountRow>([
        { $match: dateFilter },
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ])
      .toArray(),
    categoriesCol.find({}, { projection: { slug: 1, name: 1 } }).toArray(),
    productsCol
      .find({}, { projection: { _id: 1, categorySlug: 1, stock: 1 } })
      .toArray(),
    usersCol.countDocuments({ role: "customer" }),
    usersCol.countDocuments({ role: "customer", ...dateFilter }),
    ordersCol.distinct("userId", nonCancelledDateFilter),
    ordersCol
      .aggregate<{ _id: string; count: number }>([
        { $match: { orderStatus: { $ne: "CANCELLED" } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
        { $match: { count: { $gte: 2 } } },
        { $count: "repeatCount" } as unknown as Record<string, unknown>,
      ])
      .toArray()
      .catch(() => []),
    invLogsCol
      .aggregate<StockDeltaRow>([
        { $match: dateFilter },
        {
          $group: {
            _id: null,
            adjustments: { $sum: 1 },
            netDelta: { $sum: "$delta" },
          },
        },
      ])
      .toArray(),
    productsCol.countDocuments({
      isActive: true,
      stock: { $gt: 0, $lte: settings.lowStockThreshold },
    }),
    productsCol.countDocuments({ isActive: true, stock: { $lte: 0 } }),
  ]);

  // Repeat buyers count computed explicitly without fragile $count shape typing
  const repeatOrderGroups = await ordersCol
    .aggregate<{ _id: string; orderCount: number }>([
      { $match: { orderStatus: { $ne: "CANCELLED" } } },
      { $group: { _id: { $toString: "$userId" }, orderCount: { $sum: 1 } } },
    ])
    .toArray();
  void repeatCustomersRows;
  const repeatCustomersAllTime = repeatOrderGroups.filter(
    (g) => g.orderCount >= 2,
  ).length;
  const repeatPurchaseRatePct =
    repeatOrderGroups.length > 0
      ? Math.round((repeatCustomersAllTime / repeatOrderGroups.length) * 100)
      : 0;

  // Build product lookup for stock + category attribution
  const productLookup = new Map<
    string,
    { categorySlug: string; stock: number }
  >();
  for (const p of allProducts) {
    productLookup.set(p._id.toHexString(), {
      categorySlug: p.categorySlug,
      stock: p.stock,
    });
  }
  const categoryNameBySlug = new Map<string, string>();
  for (const c of allCategories) {
    categoryNameBySlug.set(c.slug, c.name);
  }

  // Category performance from range orders
  const rangeOrders = await ordersCol
    .find(nonCancelledDateFilter, { projection: { items: 1 } })
    .toArray();
  const categoryStats = new Map<
    string,
    { unitsSold: number; revenue: number; orderIndices: Set<number> }
  >();
  rangeOrders.forEach((order, orderIdx) => {
    for (const item of order.items) {
      const pInfo = productLookup.get(item.productId.toHexString());
      const slug = pInfo?.categorySlug ?? "uncategorized";
      const existing = categoryStats.get(slug) ?? {
        unitsSold: 0,
        revenue: 0,
        orderIndices: new Set<number>(),
      };
      existing.unitsSold += item.quantity;
      existing.revenue += item.itemSubtotal;
      existing.orderIndices.add(orderIdx);
      categoryStats.set(slug, existing);
    }
  });

  const categoryPerformance = Array.from(categoryStats.entries())
    .map(([categorySlug, stat]) => ({
      categorySlug,
      categoryName: categoryNameBySlug.get(categorySlug) ?? categorySlug,
      unitsSold: stat.unitsSold,
      revenue: Math.round(stat.revenue),
      orderCount: stat.orderIndices.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const summaryRow = summaryRows[0];
  const grossRevenue = Math.round(summaryRow?.grossRevenue ?? 0);
  const collectedCodRevenue = Math.round(summaryRow?.collectedCodRevenue ?? 0);
  const activeAndDeliveredOrders = summaryRow?.activeAndDeliveredOrders ?? 0;
  const averageOrderValue =
    activeAndDeliveredOrders > 0
      ? Math.round(grossRevenue / activeAndDeliveredOrders)
      : 0;

  const stockDeltaRow = stockDeltaRows[0];

  return {
    period,
    periodLabel,
    rangeStart: rangeStart.toISOString(),
    rangeEnd: rangeEnd.toISOString(),
    summary: {
      grossRevenue,
      collectedCodRevenue,
      totalOrders: totalOrdersInRange,
      activeAndDeliveredOrders,
      cancelledOrders: cancelledOrdersInRange,
      averageOrderValue,
      totalDiscountGiven: Math.round(summaryRow?.totalDiscountGiven ?? 0),
      unitsSold: summaryRow?.unitsSold ?? 0,
    },
    timeSeries: timeSeriesRows.map((row) => ({
      bucket: row._id,
      label: row._id,
      revenue: Math.round(row.revenue),
      orders: row.orders,
    })),
    productPerformance: productPerfRows.map((row) => ({
      productId: row._id,
      productName: row.productName,
      productSlug: row.productSlug,
      productImage: row.productImage,
      unitsSold: row.unitsSold,
      revenue: Math.round(row.revenue),
      currentStock: productLookup.get(row._id)?.stock ?? null,
    })),
    categoryPerformance,
    customerTrends: {
      totalCustomers,
      newCustomersInRange,
      activeOrderingCustomersInRange: distinctBuyersInRange.length,
      repeatCustomersAllTime,
      repeatPurchaseRatePct,
    },
    orderStatusBreakdown: statusBreakdownRows.map((r) => ({
      status: r._id,
      count: r.count,
    })),
    stockMovementsSummary: {
      manualAdjustmentsInRange: stockDeltaRow?.adjustments ?? 0,
      netManualStockDelta: stockDeltaRow?.netDelta ?? 0,
      lowStockCount,
      outOfStockCount,
    },
  };
}
