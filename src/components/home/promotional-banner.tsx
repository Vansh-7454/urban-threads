import Link from "next/link";
import { ArrowRight, Tag } from "lucide-react";
import type { SerializedCampaign } from "@/types/phase11";

interface PromotionalBannerProps {
  campaigns: SerializedCampaign[];
}

export function PromotionalBanner({ campaigns }: PromotionalBannerProps) {
  if (campaigns.length <= 1) return null;
  const secondary = campaigns[1];
  if (!secondary) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#2399DC] to-[#1677BB] px-6 py-5 text-white shadow-md sm:flex-row sm:items-center sm:px-8">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD52E] px-3 py-0.5 text-[11px] font-bold tracking-[0.12em] text-[#242424] uppercase">
              <Tag className="h-3 w-3" />
              {secondary.badgeText}
            </span>
            <span className="text-xs font-semibold text-[#FFF5C7]">
              {secondary.discountHighlight}
            </span>
            {secondary.linkedCouponCode ? (
              <span className="rounded-md border border-white/30 bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                CODE: {secondary.linkedCouponCode}
              </span>
            ) : null}
          </div>
          <h2 className="text-xl font-bold sm:text-2xl">{secondary.title}</h2>
          <p className="max-w-2xl text-xs text-[#E8F5FC] sm:text-sm">
            {secondary.subtitle}
          </p>
        </div>

        <Link
          href={secondary.ctaHref}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#1677BB] transition-colors hover:bg-[#FFD52E] hover:text-[#242424]"
        >
          <span>{secondary.ctaLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
