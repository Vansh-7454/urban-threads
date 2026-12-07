import type { Metadata } from "next";
import { AdminPromotionsClient } from "@/components/admin/admin-promotions-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminCampaigns } from "@/lib/services/campaigns";
import { listAdminCoupons } from "@/lib/services/coupons";
import type { SerializedCoupon } from "@/types/admin";
import type { SerializedCampaign } from "@/types/phase11";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Coupons & Campaigns",
  description: "Create and manage checkout discount codes and scheduled seasonal campaigns.",
};

export default async function AdminCouponsPage() {
  await requireAdminAuth("/admin/coupons");

  let coupons: SerializedCoupon[] = [];
  let campaigns: SerializedCampaign[] = [];
  if (isMongoConfigured()) {
    try {
      [coupons, campaigns] = await Promise.all([
        listAdminCoupons(),
        listAdminCampaigns(),
      ]);
    } catch (error) {
      console.error("[Admin Coupons] Initial load error:", error);
    }
  }

  return (
    <AdminPromotionsClient
      initialCoupons={coupons}
      initialCampaigns={campaigns}
    />
  );
}
