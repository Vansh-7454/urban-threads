import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { requireAdminAuth } from "@/lib/auth";
import { getAdminDashboardOverview } from "@/lib/services/admin-dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Business Overview",
  description: "Real-time URBAN THREADS revenue, orders, inventory, and customer overview.",
};

export default async function AdminOverviewPage() {
  const adminUser = await requireAdminAuth("/admin");
  const overview = await getAdminDashboardOverview(adminUser);

  return <AdminDashboardClient initialOverview={overview} />;
}
