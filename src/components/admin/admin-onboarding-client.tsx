"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import type { ApiResponse } from "@/types";
import type {
  SerializedStore,
  StoreReadinessReport,
  StoreUsageReport,
} from "@/types/saas";

interface AdminOnboardingClientProps {
  initialStore: SerializedStore;
  initialReadiness: StoreReadinessReport;
  usage: StoreUsageReport;
}

export function AdminOnboardingClient({
  initialStore,
  initialReadiness,
  usage,
}: AdminOnboardingClientProps) {
  const [store, setStore] = useState(initialStore);
  const [readiness, setReadiness] = useState(initialReadiness);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmitForReview() {
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/store-readiness/submit", {
        method: "POST",
        credentials: "same-origin",
      });
      const json = (await res.json()) as ApiResponse<{
        store: SerializedStore;
        readiness: StoreReadinessReport;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not submit store for launch review.",
        });
        return;
      }
      setStore(json.data.store);
      setReadiness(json.data.readiness);
      setBanner({
        tone: "success",
        text: "Your store checklist is complete and submitted for platform super-admin launch review.",
      });
    } catch {
      setBanner({ tone: "error", text: "Network error submitting review." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Store Launch &amp; Plan Overview
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            {store.name} · Launch Readiness
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Status: <span className="font-semibold text-aubergine">{store.status}</span> · Launch Stage:{" "}
            <span className="font-semibold text-plum">{store.launchStatus}</span> · Plan:{" "}
            <span className="font-semibold">{store.planCode}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={store.isPrimary ? "/" : `/s/${encodeURIComponent(store.slug)}`}
            target="_blank"
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            <span>Preview Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <Button
            type="button"
            disabled={
              submitting ||
              !readiness.ready ||
              store.launchStatus === "LIVE" ||
              store.launchStatus === "PENDING_REVIEW"
            }
            onClick={() => void handleSubmitForReview()}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Rocket className="h-4 w-4" />
            )}
            <span>
              {store.launchStatus === "LIVE"
                ? "Store Live"
                : store.launchStatus === "PENDING_REVIEW"
                  ? "Pending Super-Admin Review"
                  : "Submit for Launch Review"}
            </span>
          </Button>
        </div>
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

      {store.launchReviewNotes && store.launchStatus === "NEEDS_CHANGES" ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Review Feedback from Platform Admin</p>
          <p className="mt-1">{store.launchReviewNotes}</p>
        </div>
      ) : null}

      {/* Progress & Usage Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-aubergine">
              Setup Checklist ({readiness.completedCount}/{readiness.totalCount})
            </h2>
            <span className="rounded-full bg-peach px-3 py-1 text-xs font-semibold text-aubergine">
              {readiness.percentage}% Ready
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-peach">
            <div
              className="h-full rounded-full bg-plum transition-all"
              style={{ width: `${readiness.percentage}%` }}
            />
          </div>

          <ul className="mt-5 space-y-3">
            {readiness.checks.map((check) => (
              <li
                key={check.key}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-blush/55 bg-white p-4"
              >
                <div className="flex items-start gap-3">
                  {check.completed ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-aubergine">
                      {check.label}
                    </p>
                    <p className="text-xs text-charcoal/70">{check.description}</p>
                    {!check.completed && check.missingDetails.length > 0 ? (
                      <p className="mt-1 text-xs font-medium text-rose-700">
                        Missing: {check.missingDetails.join(" · ")}
                      </p>
                    ) : null}
                  </div>
                </div>

                {!check.completed ? (
                  <Link
                    href={check.fixHref}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                  >
                    <span>Configure</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-plum" />
            <h2 className="font-serif text-xl font-semibold text-aubergine">
              Subscription Plan Usage ({store.planCode})
            </h2>
          </div>
          <p className="text-xs text-charcoal/65">
            Subscription Status:{" "}
            <strong className="text-aubergine">{store.subscriptionStatus}</strong>
          </p>

          <dl className="space-y-3 text-xs">
            {[
              {
                label: "Products",
                used: usage.productsCount,
                max: usage.limits.maxProducts,
              },
              {
                label: "Categories",
                used: usage.categoriesCount,
                max: usage.limits.maxCategories,
              },
              {
                label: "Orders This Month",
                used: usage.monthlyOrdersCount,
                max: usage.limits.maxMonthlyOrders,
              },
              {
                label: "Store Admin Accounts",
                used: usage.adminUsersCount,
                max: usage.limits.maxAdminUsers,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-2xl border border-blush/50 bg-white px-4 py-3"
              >
                <div className="flex justify-between font-semibold text-aubergine">
                  <span>{row.label}</span>
                  <span>
                    {row.used} / {row.max <= 0 ? "Unlimited" : row.max}
                  </span>
                </div>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
