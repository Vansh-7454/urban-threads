"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Megaphone, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  CAMPAIGN_PLACEMENTS,
  type CampaignPlacement,
  type SerializedCampaign,
} from "@/types/phase11";

interface AdminCampaignsPanelProps {
  initialCampaigns: SerializedCampaign[];
}

export function AdminCampaignsPanel({
  initialCampaigns,
}: AdminCampaignsPanelProps) {
  const [campaigns, setCampaigns] =
    useState<SerializedCampaign[]>(initialCampaigns);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [badgeText, setBadgeText] = useState("SEASONAL EDIT");
  const [subtitle, setSubtitle] = useState("");
  const [discountHighlight, setDiscountHighlight] = useState("Up to 20% Off");
  const [linkedCouponCode, setLinkedCouponCode] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Explore Collection");
  const [ctaHref, setCtaHref] = useState("/shop");
  const [placement, setPlacement] =
    useState<CampaignPlacement>("HOMEPAGE_BANNER");
  const [priority, setPriority] = useState("10");
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          badgeText: badgeText.trim(),
          subtitle: subtitle.trim(),
          discountHighlight: discountHighlight.trim(),
          linkedCouponCode: linkedCouponCode.trim() || null,
          ctaLabel: ctaLabel.trim(),
          ctaHref: ctaHref.trim(),
          placement,
          priority: Number(priority) || 10,
          startDate: new Date(`${startDate}T00:00:00`).toISOString(),
          endDate: new Date(`${endDate}T23:59:59`).toISOString(),
          isActive,
        }),
      });
      const json = (await res.json()) as ApiResponse<{
        campaign: SerializedCampaign;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Unable to save promotional campaign.",
        });
        return;
      }

      setCampaigns((prev) => [json.data.campaign, ...prev]);
      setModalOpen(false);
      setTitle("");
      setSubtitle("");
      setLinkedCouponCode("");
      setBanner({
        tone: "success",
        text: `Campaign "${json.data.campaign.title}" scheduled.`,
      });
    } catch {
      setBanner({ tone: "error", text: "Network error creating campaign." });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(campaign: SerializedCampaign) {
    try {
      const res = await fetch(
        `/api/admin/campaigns/${encodeURIComponent(campaign.id)}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: !campaign.isActive }),
        },
      );
      const json = (await res.json()) as ApiResponse<{
        campaign: SerializedCampaign;
      }>;
      if (res.ok && json.success) {
        setCampaigns((prev) =>
          prev.map((c) => (c.id === campaign.id ? json.data.campaign : c)),
        );
      }
    } catch {
      // Ignore toggle error
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/admin/campaigns/${encodeURIComponent(id)}`,
        { method: "DELETE", credentials: "same-origin" },
      );
      if (res.ok) {
        setCampaigns((prev) => prev.filter((c) => c.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Scheduled Promotional Banners &amp; Seasonal Sales
          </h2>
          <p className="text-xs text-charcoal/70">
            Active campaigns within their start/end window render automatically on Homepage and Shop. Expired campaigns stop showing automatically.
          </p>
        </div>

        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Schedule Campaign</span>
        </Button>
      </div>

      {banner ? (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-xs font-medium",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/20 text-aubergine"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      {campaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No scheduled promotional campaigns"
          description="Create a seasonal sale banner linked to an active coupon code and storefront schedule."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((c) => (
            <article
              key={c.id}
              className="flex flex-col justify-between rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-peach px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-plum uppercase">
                    {c.badgeText} · {c.placement}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase",
                      c.isLiveNow
                        ? "bg-sage/25 text-aubergine"
                        : c.isExpired
                          ? "bg-error/10 text-error"
                          : "bg-peach/60 text-caramel",
                    )}
                  >
                    {c.isLiveNow
                      ? "Live Now"
                      : c.isExpired
                        ? "Expired"
                        : c.isActive
                          ? "Scheduled"
                          : "Paused"}
                  </span>
                </div>

                <h3 className="mt-2 font-serif text-xl font-semibold text-aubergine">
                  {c.title}
                </h3>
                <p className="mt-1 text-xs text-charcoal/75">{c.subtitle}</p>

                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md bg-peach/45 px-2 py-0.5 font-medium text-aubergine">
                    {c.discountHighlight}
                  </span>
                  {c.linkedCouponCode ? (
                    <span className="rounded-md bg-plum/10 px-2 py-0.5 font-mono font-semibold text-plum">
                      Code: {c.linkedCouponCode}
                    </span>
                  ) : null}
                  <span className="text-charcoal/60">
                    {c.startDate.slice(0, 10)} → {c.endDate.slice(0, 10)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-blush/45 pt-3">
                <button
                  type="button"
                  onClick={() => void handleToggleActive(c)}
                  className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-aubergine cursor-pointer"
                >
                  {c.isActive ? "Pause Campaign" : "Activate"}
                </button>
                <button
                  type="button"
                  disabled={deletingId === c.id}
                  onClick={() => void handleDelete(c.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-error hover:opacity-80 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border border-blush bg-ivory p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-aubergine">
                Schedule Promotional Campaign
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-charcoal/60 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Campaign Title *
                </span>
                <input
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Monsoon Linen Studio Edit"
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Badge Label *
                </span>
                <input
                  required
                  minLength={2}
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Subtitle *
              </span>
              <input
                required
                minLength={4}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Breathable handloom shirts & relaxed tailoring at studio pricing."
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Discount Highlight *
                </span>
                <input
                  required
                  value={discountHighlight}
                  onChange={(e) => setDiscountHighlight(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Linked Coupon Code (Opt.)
                </span>
                <input
                  value={linkedCouponCode}
                  onChange={(e) =>
                    setLinkedCouponCode(e.target.value.toUpperCase())
                  }
                  placeholder="UTMONSOON15"
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 font-mono text-sm uppercase"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Placement
                </span>
                <select
                  value={placement}
                  onChange={(e) =>
                    setPlacement(e.target.value as CampaignPlacement)
                  }
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                >
                  {CAMPAIGN_PLACEMENTS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  CTA Label
                </span>
                <input
                  required
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  CTA Path
                </span>
                <input
                  required
                  value={ctaHref}
                  onChange={(e) => setCtaHref(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Start Date *
                </span>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  End Date *
                </span>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Priority
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-xs"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
              <span>Activate immediately inside schedule window</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Save Campaign"
                )}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
