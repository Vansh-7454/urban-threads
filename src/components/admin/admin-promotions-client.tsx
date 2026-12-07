"use client";

import { useState } from "react";
import { AdminCampaignsPanel } from "@/components/admin/admin-campaigns-panel";
import { AdminCouponsClient } from "@/components/admin/admin-coupons-client";
import { cn } from "@/lib/utils";
import type { SerializedCoupon } from "@/types/admin";
import type { SerializedCampaign } from "@/types/phase11";

interface AdminPromotionsClientProps {
  initialCoupons: SerializedCoupon[];
  initialCampaigns: SerializedCampaign[];
}

export function AdminPromotionsClient({
  initialCoupons,
  initialCampaigns,
}: AdminPromotionsClientProps) {
  const [tab, setTab] = useState<"coupons" | "campaigns">("coupons");

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-full border border-blush/70 bg-ivory p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setTab("coupons")}
          className={cn(
            "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
            tab === "coupons"
              ? "bg-plum text-ivory"
              : "text-charcoal/75 hover:text-aubergine",
          )}
        >
          Discount Coupons ({initialCoupons.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("campaigns")}
          className={cn(
            "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
            tab === "campaigns"
              ? "bg-plum text-ivory"
              : "text-charcoal/75 hover:text-aubergine",
          )}
        >
          Scheduled Campaigns ({initialCampaigns.length})
        </button>
      </div>

      {tab === "coupons" ? (
        <AdminCouponsClient initialCoupons={initialCoupons} />
      ) : (
        <AdminCampaignsPanel initialCampaigns={initialCampaigns} />
      )}
    </div>
  );
}
