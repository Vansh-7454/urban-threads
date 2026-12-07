import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { OrderDetailClient } from "@/components/account/order-detail-client";
import { requireAuth } from "@/lib/auth";
import { ServiceError } from "@/lib/services/errors";
import { getCustomerOrderByNumber } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Details & Tracking",
  description: "View your URBAN THREADS order details and shipment progress.",
};

interface AccountOrderDetailPageProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export default async function AccountOrderDetailPage({
  params,
}: AccountOrderDetailPageProps) {
  const { orderNumber } = await params;
  const user = await requireAuth(`/account/orders/${orderNumber}`);

  let order;
  try {
    order = await getCustomerOrderByNumber(user.id, orderNumber);
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <AccountShell
      user={user}
      title="Order Details"
      subtitle={`Viewing order ${order.orderNumber} and live shipment progress.`}
    >
      <OrderDetailClient initialOrder={order} />
    </AccountShell>
  );
}
