"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  IndianRupee,
  Loader2,
  Mail,
  Send,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AdminAbandonedCartsOverview } from "@/lib/services/abandoned-carts";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import { ORDER_STATUS_LABELS } from "@/types/order";
import {
  ANALYTICS_PERIODS,
  type AdminSalesAnalyticsReport,
  type AnalyticsPeriod,
} from "@/types/phase11";

interface AdminAnalyticsClientProps {
  initialReport: AdminSalesAnalyticsReport;
  initialAbandoned: AdminAbandonedCartsOverview;
}

const PERIOD_BUTTONS: Array<{ key: AnalyticsPeriod; label: string }> = [
  { key: "daily", label: "Daily (14d)" },
  { key: "weekly", label: "Weekly (12w)" },
  { key: "monthly", label: "Monthly (12m)" },
  { key: "yearly", label: "Yearly (5y)" },
];

export function AdminAnalyticsClient({
  initialReport,
  initialAbandoned,
}: AdminAnalyticsClientProps) {
  const [report, setReport] = useState<AdminSalesAnalyticsReport>(initialReport);
  const [period, setPeriod] = useState<AnalyticsPeriod>(initialReport.period);
  const [loadingPeriod, setLoadingPeriod] = useState(false);

  const [abandoned, setAbandoned] =
    useState<AdminAbandonedCartsOverview>(initialAbandoned);
  const [dispatching, setDispatching] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handlePeriodChange(nextPeriod: AnalyticsPeriod) {
    if (loadingPeriod || !ANALYTICS_PERIODS.includes(nextPeriod)) return;
    setPeriod(nextPeriod);
    setLoadingPeriod(true);
    try {
      const res = await fetch(`/api/admin/analytics?period=${nextPeriod}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<AdminSalesAnalyticsReport>;
      if (res.ok && json.success) {
        setReport(json.data);
      }
    } finally {
      setLoadingPeriod(false);
    }
  }

  async function handleSendAbandonedReminders(targetUserId?: string) {
    if (dispatching) return;
    setDispatching(true);
    setRecoveryFeedback(null);

    try {
      const res = await fetch("/api/admin/abandoned-carts/send", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thresholdHours: abandoned.thresholdHours,
          ...(targetUserId ? { userIds: [targetUserId] } : {}),
        }),
      });
      const json = (await res.json()) as ApiResponse<{
        emailProviderConfigured: boolean;
        sentCount: number;
        message: string;
      }>;
      if (!res.ok || !json.success) {
        setRecoveryFeedback({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Failed to trigger abandoned cart emails.",
        });
        return;
      }

      setRecoveryFeedback({
        tone: json.data.emailProviderConfigured && json.data.sentCount > 0
          ? "success"
          : "error",
        text: json.data.message,
      });

      const refreshRes = await fetch(
        `/api/admin/abandoned-carts?thresholdHours=${abandoned.thresholdHours}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const refreshJson =
        (await refreshRes.json()) as ApiResponse<AdminAbandonedCartsOverview>;
      if (refreshRes.ok && refreshJson.success) {
        setAbandoned(refreshJson.data);
      }
    } catch {
      setRecoveryFeedback({
        tone: "error",
        text: "Network error dispatching recovery reminders.",
      });
    } finally {
      setDispatching(false);
    }
  }

  const maxBucketRevenue = Math.max(
    1,
    ...report.timeSeries.map((pt) => pt.revenue),
  );

  return (
    <div className="space-y-8">
      {/* Header + Period Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Live Store Intelligence
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Sales Analytics &amp; Cart Recovery
          </h1>
          <p className="text-xs text-charcoal/70">{report.periodLabel}</p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-full border border-blush/70 bg-ivory p-1">
          {PERIOD_BUTTONS.map((btn) => (
            <button
              key={btn.key}
              type="button"
              disabled={loadingPeriod}
              onClick={() => void handlePeriodChange(btn.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                period === btn.key
                  ? "bg-plum text-ivory"
                  : "text-charcoal/75 hover:text-aubergine",
              )}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
            <IndianRupee className="h-3.5 w-3.5" />
            Gross Order Revenue
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-aubergine">
            {formatINR(report.summary.grossRevenue)}
          </p>
          <p className="mt-1 text-xs text-charcoal/70">
            Collected COD: {formatINR(report.summary.collectedCodRevenue)}
          </p>
        </div>

        <div className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            Average Order Value
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-aubergine">
            {formatINR(report.summary.averageOrderValue)}
          </p>
          <p className="mt-1 text-xs text-charcoal/70">
            {report.summary.activeAndDeliveredOrders} active ·{" "}
            {report.summary.cancelledOrders} cancelled
          </p>
        </div>

        <div className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
            <Users className="h-3.5 w-3.5" />
            Customer Trends
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-aubergine">
            {report.customerTrends.repeatPurchaseRatePct}%
          </p>
          <p className="mt-1 text-xs text-charcoal/70">
            Repeat rate · +{report.customerTrends.newCustomersInRange} new in period
          </p>
        </div>

        <div className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
            <Boxes className="h-3.5 w-3.5" />
            Stock &amp; Units Sold
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-aubergine">
            {report.summary.unitsSold} units
          </p>
          <p className="mt-1 text-xs text-charcoal/70">
            {report.stockMovementsSummary.lowStockCount} low stock ·{" "}
            {report.stockMovementsSummary.manualAdjustmentsInRange} adjustments
          </p>
        </div>
      </div>

      {/* Revenue Time Series + Order Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-aubergine">
              <BarChart3 className="h-5 w-5 text-plum" />
              Revenue Trend
            </h2>
            {loadingPeriod ? (
              <Loader2 className="h-4 w-4 animate-spin text-plum" />
            ) : null}
          </div>

          {report.timeSeries.length === 0 ? (
            <p className="mt-4 text-sm text-charcoal/70">
              No non-cancelled orders recorded inside this timeframe yet.
            </p>
          ) : (
            <div className="mt-5 space-y-2.5">
              {report.timeSeries.map((pt) => {
                const widthPct = Math.max(
                  4,
                  Math.round((pt.revenue / maxBucketRevenue) * 100),
                );
                return (
                  <div
                    key={pt.bucket}
                    className="grid grid-cols-12 items-center gap-2 text-xs"
                  >
                    <span className="col-span-3 font-mono text-charcoal/75">
                      {pt.label}
                    </span>
                    <div className="col-span-6 h-3 overflow-hidden rounded-full bg-peach/50">
                      <div
                        className="h-full rounded-full bg-plum"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="col-span-3 text-right font-medium text-aubergine">
                      {formatINR(pt.revenue)} ({pt.orders})
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-4">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Order Breakdown &amp; Stock
          </h2>
          <div className="mt-4 space-y-2 text-xs">
            {report.orderStatusBreakdown.length === 0 ? (
              <p className="text-charcoal/70">No orders in range.</p>
            ) : (
              report.orderStatusBreakdown.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between rounded-xl bg-peach/30 px-3 py-2"
                >
                  <span className="font-medium text-aubergine">
                    {ORDER_STATUS_LABELS[row.status]}
                  </span>
                  <span className="font-semibold text-plum">{row.count}</span>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 border-t border-blush/45 pt-4 text-xs text-charcoal/75 space-y-1">
            <p>
              Manual Stock Adjustments:{" "}
              <strong>
                {report.stockMovementsSummary.manualAdjustmentsInRange}
              </strong>{" "}
              (Net {report.stockMovementsSummary.netManualStockDelta >= 0 ? "+" : ""}
              {report.stockMovementsSummary.netManualStockDelta})
            </p>
            <p>
              Out of Stock SKUs:{" "}
              <strong className="text-error">
                {report.stockMovementsSummary.outOfStockCount}
              </strong>
            </p>
            <Link
              href="/admin/inventory"
              className="mt-2 inline-block font-semibold text-plum underline underline-offset-4 hover:text-aubergine"
            >
              Inspect Stock Ledger →
            </Link>
          </div>
        </section>
      </div>

      {/* Category & Product Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Category Performance
          </h2>
          {report.categoryPerformance.length === 0 ? (
            <p className="mt-4 text-sm text-charcoal/70">
              No category sales recorded in this period.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-blush/50 text-charcoal/65 uppercase">
                  <tr>
                    <th className="py-2">Category</th>
                    <th className="py-2 text-right">Units</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blush/35">
                  {report.categoryPerformance.map((cat) => (
                    <tr key={cat.categorySlug}>
                      <td className="py-2.5 font-medium text-aubergine">
                        {cat.categoryName}
                      </td>
                      <td className="py-2.5 text-right">{cat.unitsSold}</td>
                      <td className="py-2.5 text-right font-semibold text-plum">
                        {formatINR(cat.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Top Performing Garments
          </h2>
          {report.productPerformance.length === 0 ? (
            <p className="mt-4 text-sm text-charcoal/70">
              No garment sales recorded in this period.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-blush/50 text-charcoal/65 uppercase">
                  <tr>
                    <th className="py-2">Product</th>
                    <th className="py-2 text-right">Units</th>
                    <th className="py-2 text-right">Stock</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blush/35">
                  {report.productPerformance.map((prod) => (
                    <tr key={prod.productId}>
                      <td className="py-2.5 font-medium text-aubergine">
                        {prod.productName}
                      </td>
                      <td className="py-2.5 text-right">{prod.unitsSold}</td>
                      <td className="py-2.5 text-right">
                        {prod.currentStock ?? "—"}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-plum">
                        {formatINR(prod.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Abandoned Cart Recovery */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <ShoppingCart className="h-3.5 w-3.5" />
              Abandoned Cart Recovery ({abandoned.thresholdHours}h+ Inactive)
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-aubergine">
              Inactive Bags &amp; Consented Recovery
            </h2>
          </div>

          <Button
            size="sm"
            disabled={dispatching || abandoned.stats.readyToSendCount === 0}
            onClick={() => void handleSendAbandonedReminders()}
          >
            {dispatching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              Send Opted-In Reminders ({abandoned.stats.readyToSendCount})
            </span>
          </Button>
        </div>

        {!abandoned.emailProviderConfigured ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-caramel/45 bg-peach/45 p-3.5 text-xs text-aubergine">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <span>
              <strong>RESEND_API_KEY is not configured.</strong> Recovery emails
              remain disabled until email credentials are set in{" "}
              <code>.env.local</code>; reminders will never be falsely marked sent.
            </span>
          </div>
        ) : null}

        {recoveryFeedback ? (
          <p
            className={cn(
              "mt-3 rounded-2xl border px-4 py-2.5 text-xs font-medium",
              recoveryFeedback.tone === "success"
                ? "border-sage/60 bg-sage/20 text-aubergine"
                : "border-error/40 bg-error/10 text-error",
            )}
          >
            {recoveryFeedback.text}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-2xl bg-peach/30 p-3">
            <p className="text-charcoal/70">Abandoned Bags</p>
            <p className="mt-0.5 text-lg font-semibold text-aubergine">
              {abandoned.stats.totalAbandonedCarts}
            </p>
          </div>
          <div className="rounded-2xl bg-peach/30 p-3">
            <p className="text-charcoal/70">Potential Value</p>
            <p className="mt-0.5 text-lg font-semibold text-aubergine">
              {formatINR(abandoned.stats.potentialRecoveryValue)}
            </p>
          </div>
          <div className="rounded-2xl bg-peach/30 p-3">
            <p className="text-charcoal/70">Marketing Opted-In</p>
            <p className="mt-0.5 text-lg font-semibold text-aubergine">
              {abandoned.stats.consentedCartsCount}
            </p>
          </div>
          <div className="rounded-2xl bg-peach/30 p-3">
            <p className="text-charcoal/70">Reminders Sent</p>
            <p className="mt-0.5 text-lg font-semibold text-plum">
              {abandoned.stats.remindersSentCount}
            </p>
          </div>
        </div>

        {abandoned.carts.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-blush/50 text-charcoal/65 uppercase">
                <tr>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Bag Items</th>
                  <th className="py-2 text-right">Value</th>
                  <th className="py-2 text-right">Inactive</th>
                  <th className="py-2 text-right">Consent &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {abandoned.carts.map((c) => (
                  <tr key={c.cartId}>
                    <td className="py-2.5">
                      <p className="font-medium text-aubergine">
                        {c.customerName}
                      </p>
                      <p className="text-[11px] text-charcoal/65">
                        {c.customerEmail}
                      </p>
                    </td>
                    <td className="py-2.5">
                      {c.itemCount} item(s) ·{" "}
                      {c.previewItems.map((i) => i.productName).join(", ")}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-plum">
                      {formatINR(c.cartValue)}
                    </td>
                    <td className="py-2.5 text-right">{c.inactiveHours}h</td>
                    <td className="py-2.5 text-right">
                      {!c.hasMarketingConsent ? (
                        <span className="text-[11px] text-charcoal/60">
                          No Marketing Consent
                        </span>
                      ) : c.reminderAlreadySentForSnapshot ? (
                        <span className="text-[11px] font-medium text-plum">
                          Reminder Sent
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={dispatching}
                          onClick={() => void handleSendAbandonedReminders(c.userId)}
                        >
                          <Mail className="h-3 w-3" />
                          <span>Send</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-xs text-charcoal/70">
            No abandoned shopping bags exceed {abandoned.thresholdHours} hours right now.
          </p>
        )}
      </section>
    </div>
  );
}
