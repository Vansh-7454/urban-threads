import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminOrderDetailClient } from "@/components/admin/admin-order-detail-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import { ServiceError } from "@/lib/services/errors";
import { getAdminOrderByNumber } from "@/lib/services/orders";
import { getShippingProviderSummary } from "@/lib/services/shipping";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Manage Order",
  description: "Update order fulfillment status, tracking, and COD collection.",
};

interface AdminOrderDetailPageProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export default async function AdminOrderDetailPage({
  params,
}: AdminOrderDetailPageProps) {
  const { orderNumber } = await params;
  const adminUser = await requireAdminAuth(`/admin/orders/${orderNumber}`);

  if (!isMongoConfigured()) {
    notFound();
  }

  let order;
  try {
    order = await getAdminOrderByNumber(orderNumber, adminUser);
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }

  const providerSummary = getShippingProviderSummary();
  return (
    <AdminOrderDetailClient
      initialOrder={order}
      providerSummary={providerSummary}
    />
  );
}
