import type { Metadata } from "next";
import { AdminOrdersClient } from "@/components/admin/admin-orders-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import {
  listAdminOrders,
  type AdminOrderListResult,
} from "@/lib/services/orders";
import {
  SHIPPING_FILTER_VALUES,
  type ShippingFilterValue,
} from "@/lib/validators/order";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Order Management",
  description: "Manage customer orders, shipment tracking, and COD collection.",
};

interface AdminOrdersPageProps {
  searchParams: Promise<{
    search?: string;
    shippingFilter?: string;
  }>;
}

export default async function AdminOrdersPage({
  searchParams,
}: AdminOrdersPageProps) {
  const adminUser = await requireAdminAuth("/admin/orders");
  const resolvedSearchParams = await searchParams;
  const initialSearch = resolvedSearchParams.search?.trim() ?? "";
  const rawShippingFilter = resolvedSearchParams.shippingFilter?.trim().toUpperCase() ?? "";
  const initialShippingFilter: ShippingFilterValue =
    (SHIPPING_FILTER_VALUES as readonly string[]).includes(rawShippingFilter)
      ? (rawShippingFilter as ShippingFilterValue)
      : "ALL";

  let initialData: AdminOrderListResult = {
    orders: [],
    metrics: {
      totalOrders: 0,
      activeOrders: 0,
      pendingCodOrders: 0,
      deliveredOrders: 0,
      cancelledOrders: 0,
    },
    pagination: {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };

  if (isMongoConfigured()) {
    try {
      initialData = await listAdminOrders(
        {
          page: 1,
          limit: 20,
          search: initialSearch || undefined,
          shippingFilter:
            initialShippingFilter !== "ALL" ? initialShippingFilter : undefined,
        },
        adminUser,
      );
    } catch (error) {
      console.error("[Admin Orders] Initial load error:", error);
    }
  }

  return (
    <AdminOrdersClient
      initialData={initialData}
      initialSearch={initialSearch}
      initialShippingFilter={initialShippingFilter}
    />
  );
}
