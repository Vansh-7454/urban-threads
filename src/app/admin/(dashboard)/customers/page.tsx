import type { Metadata } from "next";
import { AdminCustomersClient } from "@/components/admin/admin-customers-client";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminCustomers } from "@/lib/services/admin-customers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Customers",
  description: "Manage registered URBAN THREADS customers and account status.",
};

export default async function AdminCustomersPage() {
  const adminUser = await requireAdminAuth("/admin/customers");
  const initialData = await listAdminCustomers(
    { page: 1, limit: 20 },
    adminUser,
  );

  return <AdminCustomersClient initialData={initialData} />;
}
