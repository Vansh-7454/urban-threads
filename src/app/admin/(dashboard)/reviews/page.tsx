import type { Metadata } from "next";
import { AdminReviewsClient } from "@/components/admin/admin-reviews-client";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminReviews } from "@/lib/services/reviews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Product Reviews",
  description: "Moderate customer garment reviews.",
};

export default async function AdminReviewsPage() {
  await requireAdminAuth("/admin/reviews");
  const initialData = await listAdminReviews({
    page: 1,
    limit: 20,
    status: "ALL",
  });

  return <AdminReviewsClient initialData={initialData} />;
}
