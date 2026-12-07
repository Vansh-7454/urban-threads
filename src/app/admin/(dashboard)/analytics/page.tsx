import type { Metadata } from "next";
import { AdminAnalyticsClient } from "@/components/admin/admin-analytics-client";
import { requireAdminAuth } from "@/lib/auth";
import { getAdminAbandonedCarts } from "@/lib/services/abandoned-carts";
import { getAdminSalesAnalytics } from "@/lib/services/analytics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Analytics & Cart Recovery",
  description:
    "Daily, weekly, monthly, and yearly sales analytics, category/product performance, and consented abandoned cart recovery.",
};

export default async function AdminAnalyticsPage() {
  await requireAdminAuth("/admin/analytics");
  const [report, abandoned] = await Promise.all([
    getAdminSalesAnalytics("daily"),
    getAdminAbandonedCarts(),
  ]);

  return (
    <AdminAnalyticsClient
      initialReport={report}
      initialAbandoned={abandoned}
    />
  );
}
