"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ban,
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MailPlus,
  Rocket,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { PlatformStoreDetailItem } from "@/lib/services/stores";
import {
  SAAS_PLAN_CODES,
  STORE_STATUSES,
  type SaasPlanCode,
  type SerializedOnboardingInvite,
  type SerializedSaasPlan,
} from "@/types/saas";

interface PlatformOverviewClientProps {
  initialSummary: {
    totalStores: number;
    activeStores: number;
    onboardingStores: number;
    pendingReviewStores: number;
    suspendedStores: number;
    totalPlatformOrders: number;
    totalPlatformRevenue: number;
  };
  initialStores: PlatformStoreDetailItem[];
  initialInvites: SerializedOnboardingInvite[];
  plans: SerializedSaasPlan[];
}

export function PlatformOverviewClient({
  initialSummary,
  initialStores,
  initialInvites,
  plans,
}: PlatformOverviewClientProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [stores, setStores] = useState(initialStores);
  const [invites, setInvites] = useState(initialInvites);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loadingList, setLoadingList] = useState(false);

  // Invite form state
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [planCode, setPlanCode] = useState<SaasPlanCode>("STARTER");
  const [expiresInHours, setExpiresInHours] = useState("72");
  const [inviting, setInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [emailConfiguredNote, setEmailConfiguredNote] = useState<boolean | null>(
    null,
  );

  const [busyStoreId, setBusyStoreId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function refreshOverview(nextStatus = statusFilter, nextSearch = search) {
    setLoadingList(true);
    try {
      const qs = new URLSearchParams();
      if (nextStatus !== "ALL") qs.set("status", nextStatus);
      if (nextSearch.trim()) qs.set("search", nextSearch.trim());
      const res = await fetch(`/api/platform/overview?${qs.toString()}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<{
        summary: typeof initialSummary;
        stores: PlatformStoreDetailItem[];
        invites: SerializedOnboardingInvite[];
      }>;
      if (res.ok && json.success) {
        setSummary(json.data.summary);
        setStores(json.data.stores);
        setInvites(json.data.invites);
      }
    } finally {
      setLoadingList(false);
    }
  }

  async function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    setInviting(true);
    setBanner(null);
    setGeneratedLink(null);
    try {
      const res = await fetch("/api/platform/invitations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: storeName.trim(),
          storeSlug: storeSlug.trim().toLowerCase(),
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim().toLowerCase(),
          planCode,
          expiresInHours: Number(expiresInHours) || 72,
        }),
      });
      const json = (await res.json()) as ApiResponse<{
        onboardingUrl: string;
        emailConfigured: boolean;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Could not send invite.",
        });
        return;
      }

      setGeneratedLink(json.data.onboardingUrl);
      setEmailConfiguredNote(json.data.emailConfigured);
      setStoreName("");
      setStoreSlug("");
      setOwnerName("");
      setOwnerEmail("");
      setBanner({
        tone: "success",
        text: "Isolated store workspace and expiring onboarding invite created.",
      });
      await refreshOverview();
    } catch {
      setBanner({ tone: "error", text: "Network error creating invitation." });
    } finally {
      setInviting(false);
    }
  }

  async function handleStoreAction(
    id: string,
    payload: Record<string, unknown>,
  ) {
    setBusyStoreId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/platform/stores/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<PlatformStoreDetailItem>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Update failed.",
        });
        return;
      }
      setBanner({
        tone: "success",
        text: `Updated store "${json.data.store.name}" (${json.data.store.status}).`,
      });
      await refreshOverview();
    } catch {
      setBanner({ tone: "error", text: "Network error updating store." });
    } finally {
      setBusyStoreId(null);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    const res = await fetch(
      `/api/platform/invitations/${encodeURIComponent(inviteId)}`,
      { method: "DELETE", credentials: "same-origin" },
    );
    if (res.ok) {
      await refreshOverview();
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            SaaS Fleet &amp; Client Onboarding
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Platform Overview
          </h1>
        </div>

        <Button
          type="button"
          onClick={() => setShowInviteForm((prev) => !prev)}
        >
          <MailPlus className="h-4 w-4" />
          <span>{showInviteForm ? "Close Invite Panel" : "Invite New Store Owner"}</span>
        </Button>
      </div>

      {/* Billing Mode Notice */}
      <div className="rounded-2xl border border-blush/70 bg-peach/40 px-4 py-3 text-xs text-aubergine">
        <strong>Plan &amp; Billing Governance:</strong> Subscription tiers, usage quotas, and launch approvals are managed here. Automated payment billing integration remains cleanly separated until an approved billing provider and credentials are configured.
      </div>

      {banner ? (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
            banner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {banner.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {generatedLink ? (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
          <p className="font-semibold">
            Secure Onboarding Link Ready (Single-Use · Expiring)
          </p>
          <p className="mt-1">
            {emailConfiguredNote
              ? "An onboarding invitation email was dispatched and you may also copy the link below:"
              : "Email provider (RESEND_API_KEY) is not configured — share this secure onboarding link manually:"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-white px-3 py-1.5 font-mono text-xs border border-emerald-200">
              {generatedLink}
            </code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void navigator.clipboard?.writeText(generatedLink)}
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Link</span>
            </Button>
          </div>
        </div>
      ) : null}

      {showInviteForm ? (
        <form
          onSubmit={handleCreateInvite}
          className="grid grid-cols-1 gap-4 rounded-3xl border border-blush/65 bg-ivory p-6 shadow-xs sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <h2 className="font-serif text-xl font-semibold text-aubergine">
              Provision Isolated Client Store &amp; Onboarding Invite
            </h2>
          </div>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">Store Name *</span>
            <input
              required
              value={storeName}
              onChange={(e) => {
                setStoreName(e.target.value);
                if (!storeSlug) {
                  setStoreSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, ""),
                  );
                }
              }}
              placeholder="Atelier Jaipur"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">Store URL Slug *</span>
            <input
              required
              value={storeSlug}
              onChange={(e) => setStoreSlug(e.target.value.toLowerCase())}
              placeholder="atelier-jaipur"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 font-mono text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">Owner Full Name *</span>
            <input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Meera Rathore"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">Owner Email *</span>
            <input
              required
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="meera@atelierjaipur.in"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">SaaS Plan *</span>
            <select
              value={planCode}
              onChange={(e) => setPlanCode(e.target.value as SaasPlanCode)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            >
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase text-charcoal/75">Invite Expiry (Hours)</span>
            <input
              type="number"
              min={1}
              max={336}
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>

          <div className="flex justify-end sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={inviting}>
              {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
              <span>Generate Invite Link</span>
            </Button>
          </div>
        </form>
      ) : null}

      {/* Fleet KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: "Active Stores", value: summary.activeStores },
          { label: "Onboarding", value: summary.onboardingStores },
          { label: "Pending Review", value: summary.pendingReviewStores },
          { label: "Suspended", value: summary.suspendedStores },
          {
            label: "Platform Revenue",
            value: formatINR(summary.totalPlatformRevenue),
            sub: `${summary.totalPlatformOrders} orders`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-blush/60 bg-ivory p-5 shadow-2xs"
          >
            <p className="text-xs font-semibold text-charcoal/70">{card.label}</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-aubergine">
              {card.value}
            </p>
            {card.sub ? (
              <p className="mt-0.5 text-[11px] text-charcoal/60">{card.sub}</p>
            ) : null}
          </div>
        ))}
      </section>

      {/* Stores Filter */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-blush/60 bg-ivory p-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search stores by name, slug, or owner email..."
          className="min-w-[220px] flex-1 rounded-xl border border-blush/80 bg-white px-3.5 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void refreshOverview(e.target.value, search);
          }}
          className="rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          {STORE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <Button
          type="button"
          size="sm"
          disabled={loadingList}
          onClick={() => void refreshOverview()}
        >
          {loadingList ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
        </Button>
      </div>

      {/* Store Fleet Table */}
      <div className="space-y-4">
        {stores.map(({ store, readiness, usage }) => (
          <div
            key={store.id}
            className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Building2 className="h-4 w-4 text-plum" />
                  <h2 className="font-serif text-xl font-semibold text-aubergine">
                    {store.name}
                  </h2>
                  {store.isPrimary ? (
                    <span className="rounded-full bg-aubergine px-2.5 py-0.5 text-[10px] font-semibold text-ivory">
                      PRIMARY FLAGSHIP
                    </span>
                  ) : null}
                  <span className="rounded-full border border-blush/80 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-plum">
                    {store.status}
                  </span>
                  <span className="rounded-full bg-peach px-2.5 py-0.5 text-[11px] font-semibold text-aubergine">
                    Launch: {store.launchStatus} ({readiness.percentage}%)
                  </span>
                </div>
                <p className="mt-1 text-xs text-charcoal/70">
                  Slug: <code>/{store.isPrimary ? "" : `s/${store.slug}`}</code> · Owner:{" "}
                  {store.ownerEmail ?? "Unclaimed"} · Plan:{" "}
                  <strong>{store.planCode}</strong> ({store.subscriptionStatus})
                </p>
                <p className="mt-1 text-xs text-charcoal/65">
                  Usage: {usage.productsCount}/{usage.limits.maxProducts || "∞"} products ·{" "}
                  {usage.categoriesCount}/{usage.limits.maxCategories || "∞"} categories ·{" "}
                  {usage.monthlyOrdersCount}/{usage.limits.maxMonthlyOrders || "∞"} orders/mo
                </p>
                {!readiness.ready ? (
                  <p className="mt-1 text-xs text-amber-800">
                    Pending launch checks:{" "}
                    {readiness.checks
                      .filter((c) => !c.completed)
                      .map((c) => c.label)
                      .join(", ")}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={store.isPrimary ? "/" : `/s/${encodeURIComponent(store.slug)}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-full border border-blush/75 bg-white px-3 py-1.5 text-xs font-medium text-charcoal hover:border-plum"
                >
                  <span>Visit</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>

                <select
                  aria-label={`Change plan for ${store.name}`}
                  value={store.planCode}
                  disabled={busyStoreId === store.id}
                  onChange={(e) =>
                    void handleStoreAction(store.id, {
                      action: "UPDATE_PLAN",
                      planCode: e.target.value,
                    })
                  }
                  className="rounded-full border border-blush/75 bg-white px-3 py-1.5 text-xs font-semibold text-aubergine"
                >
                  {SAAS_PLAN_CODES.map((code) => (
                    <option key={code} value={code}>
                      Plan: {code}
                    </option>
                  ))}
                </select>

                {store.launchStatus !== "LIVE" ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyStoreId === store.id || !readiness.ready}
                    title={
                      readiness.ready
                        ? "Approve & activate store"
                        : "Complete all 6 readiness checks before approving"
                    }
                    onClick={() =>
                      void handleStoreAction(store.id, {
                        action: "APPROVE_LAUNCH",
                      })
                    }
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>Approve Launch</span>
                  </Button>
                ) : null}

                {!store.isPrimary ? (
                  store.status === "SUSPENDED" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyStoreId === store.id}
                      onClick={() =>
                        void handleStoreAction(store.id, {
                          action: "REACTIVATE_STORE",
                        })
                      }
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reactivate</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyStoreId === store.id}
                      onClick={() =>
                        void handleStoreAction(store.id, {
                          action: "SUSPEND_STORE",
                          reason: "Suspended by SaaS platform operator",
                        })
                      }
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>Suspend</span>
                    </Button>
                  )
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Onboarding Invites */}
      {invites.length > 0 ? (
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Recent Store Onboarding Invitations
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-blush/50 text-[11px] font-semibold uppercase text-aubergine">
                <tr>
                  <th className="py-2 pr-4">Store</th>
                  <th className="py-2 pr-4">Owner</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Expires</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {invites.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 pr-4 font-semibold text-aubergine">
                      {inv.storeName} (<code>{inv.storeSlug}</code>)
                    </td>
                    <td className="py-2.5 pr-4">{inv.ownerEmail}</td>
                    <td className="py-2.5 pr-4">{inv.planCode}</td>
                    <td className="py-2.5 pr-4 font-semibold">{inv.status}</td>
                    <td className="py-2.5 pr-4">
                      {new Date(inv.expiresAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="py-2.5 text-right">
                      {inv.status === "PENDING" ? (
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv.id)}
                          className="text-rose-700 hover:underline cursor-pointer"
                        >
                          Revoke
                        </button>
                      ) : (
                        <span className="text-charcoal/50">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
