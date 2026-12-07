import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminCustomerDetailClient } from "@/components/admin/admin-customer-detail-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import { getAdminCustomerDetail } from "@/lib/services/admin-customers";
import { ServiceError } from "@/lib/services/errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Customer Profile",
  description: "Inspect customer orders, saved addresses, and account status.",
};

interface AdminCustomerDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCustomerDetailPage({
  params,
}: AdminCustomerDetailPageProps) {
  const { id } = await params;
  const adminUser = await requireAdminAuth(`/admin/customers/${id}`);

  if (!isMongoConfigured()) {
    notFound();
  }

  try {
    const customer = await getAdminCustomerDetail(id, adminUser);
    return <AdminCustomerDetailClient initialCustomer={customer} />;
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }
}
