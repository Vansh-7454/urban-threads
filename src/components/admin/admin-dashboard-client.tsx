"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  Clock,
  LifeBuoy,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  Users,
} from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { AdminDashboardOverview } from "@/types/admin";
import { ORDER_STATUS_LABELS } from "@/types/order";

interface AdminDashboardClientProps {
  initialOverview: AdminDashboardOverview;
}

export function AdminDashboardClient({
  initialOverview,
}: AdminDashboardClientProps) {
  const [overview, setOverview] =
    useState<AdminDashboardOverview>(initialOverview);
  const [refreshing, setRefreshing] = useState(false);
  const isDev = process.env.NODE_ENV === "development";

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/dashboard", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload =
        (await res.json()) as ApiResponse<AdminDashboardOverview>;
      if (res.ok && payload.success) {
        setOverview(payload.data);
      }
    } finally {
      setRefreshing(false);
    }
  }

  const { kpis } = overview;
  const maxDayRevenue = Math.max(
    1,
    ...overview.revenueTrend.map((d) => d.revenue),
  );
  const totalDistOrders = Math.max(
    1,
    overview.statusDistribution.reduce((s, x) => s + x.count, 0),
  );

  return (
    <div className="space-y-8">
      {/* Clean Vibrant Header with Quick Add Product */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] p-6 text-white shadow-sm sm:p-7">
        <div>
          <span className="inline-block rounded-full bg-[#FFD52E] px-3 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#242424] uppercase">
            Live Store Overview
          </span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">
            Store <span className="font-script text-[#FFD52E]">Dashboard</span>
          </h1>
          <p className="mt-1 text-sm text-[#E8F5FC]">
            Track real sales, publish products, manage variant stock, and assist customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/products/new"
            className={buttonClasses({ variant: "sunshine", size: "sm" })}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Product</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="border-white/35 bg-white/15 text-white hover:bg-white hover:text-[#1677BB]"
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Multi-Colour Primary Metric Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Emerald Revenue Card */}
        <div className="overflow-hidden rounded-3xl border-2 border-[#A7F3D0] bg-white p-5 shadow-xs">
          <div className="h-1.5 w-14 rounded-full bg-[#10B981] mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#047857] uppercase">
              Total Sales
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981] text-white">
              <Banknote className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-[#242424]">
            {formatINR(kpis.grossRevenue)}
          </p>
          <p className="mt-1.5 text-xs text-[#526071]">
            Collected COD: {formatINR(kpis.collectedCodRevenue)}
          </p>
        </div>

        {/* Sky Blue Total Orders Card */}
        <Link
          href="/admin/orders"
          className="overflow-hidden rounded-3xl border-2 border-[#9BD6F7] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#2399DC]"
        >
          <div className="h-1.5 w-14 rounded-full bg-[#2399DC] mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#1677BB] uppercase">
              Total Orders
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2399DC] text-white">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-[#242424]">
            {kpis.totalOrders}
          </p>
          <p className="mt-1.5 text-xs text-[#526071]">
            {kpis.deliveredOrders} delivered · {kpis.cancelledOrders} cancelled
          </p>
        </Link>

        {/* Sunshine Yellow Products Card */}
        <Link
          href="/admin/products"
          className="overflow-hidden rounded-3xl border-2 border-[#FFE373] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#EAB308]"
        >
          <div className="h-1.5 w-14 rounded-full bg-[#FFD52E] mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#B45309] uppercase">
              Products
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFD52E] text-[#242424]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-[#242424]">
            {kpis.totalProducts}
          </p>
          <p className="mt-1.5 text-xs text-[#526071]">
            {kpis.activeProducts} live on website
          </p>
        </Link>

        {/* Vibrant Red Customers Card */}
        <Link
          href="/admin/customers"
          className="overflow-hidden rounded-3xl border-2 border-[#FAC1C4] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#EF3D45]"
        >
          <div className="h-1.5 w-14 rounded-full bg-[#EF3D45] mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#EF3D45] uppercase">
              Customers
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EF3D45] text-white">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-3xl font-bold text-[#242424]">
            {kpis.totalCustomers}
          </p>
          <p className="mt-1.5 text-xs text-[#526071]">
            Registered accounts
          </p>
        </Link>
      </section>

      {/* Row 2: Multi-Colour Daily Attention Queue */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/orders?shippingFilter=NEEDS_SHIPMENT"
          className="flex items-center justify-between rounded-2xl border border-[#DCEEF9] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#2399DC]"
        >
          <div>
            <p className="text-xs font-semibold text-[#526071]">
              Pending Shipment
            </p>
            <p className="mt-0.5 font-serif text-2xl font-bold text-[#1677BB]">
              {overview.shippingSummary?.pendingShipmentsCount ?? kpis.pendingOrders}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5FC] text-[#1677BB]">
            <Truck className="h-5 w-5" />
          </span>
        </Link>

        <Link
          href="/admin/inventory?stockFilter=LOW_STOCK"
          className="flex items-center justify-between rounded-2xl border border-[#FFE373] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#EAB308]"
        >
          <div>
            <p className="text-xs font-semibold text-[#526071]">
              Low / Out of Stock
            </p>
            <p className="mt-0.5 font-serif text-2xl font-bold text-[#B45309]">
              {kpis.lowStockCount}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF5C7] text-[#B45309]">
            <AlertTriangle className="h-5 w-5" />
          </span>
        </Link>

        <Link
          href="/admin/orders?shippingFilter=DELAYED"
          className="flex items-center justify-between rounded-2xl border border-[#FAC1C4] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#EF3D45]"
        >
          <div>
            <p className="text-xs font-semibold text-[#526071]">
              Delayed ({overview.shippingSummary?.providerName ?? "Manual"})
            </p>
            <p className="mt-0.5 font-serif text-2xl font-bold text-[#EF3D45]">
              {overview.shippingSummary?.delayedDeliveriesCount ?? 0}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE7E8] text-[#EF3D45]">
            <Clock className="h-5 w-5" />
          </span>
        </Link>

        <Link
          href="/admin/support"
          className="flex items-center justify-between rounded-2xl border border-[#A7F3D0] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#10B981]"
        >
          <div>
            <p className="text-xs font-semibold text-[#526071]">
              Open Support Tickets
            </p>
            <p className="mt-0.5 font-serif text-2xl font-bold text-[#047857]">
              {overview.supportSummary?.unresolvedTicketsCount ?? 0}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
            <LifeBuoy className="h-5 w-5" />
          </span>
        </Link>
      </section>

      {/* Revenue Trend Chart (Last 14 Days) + Order Status Distribution */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-3xl border-2 border-[#DCEEF9] bg-white p-6 shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#242424]">
                14-Day Sales &amp; Revenue Trend
              </h2>
              <p className="text-xs text-[#526071]">
                Daily active order revenue in INR (cancelled orders excluded)
              </p>
            </div>
            <span className="rounded-full bg-[#E8F5FC] px-3 py-1 text-[11px] font-bold text-[#1677BB]">
              Real MongoDB Data
            </span>
          </div>

          <div className="mt-6 flex h-52 items-end gap-2 border-b border-[#DCEEF9] pb-2">
            {overview.revenueTrend.map((pt) => {
              const heightPct =
                pt.revenue > 0
                  ? Math.max(8, Math.round((pt.revenue / maxDayRevenue) * 100))
                  : 3;
              return (
                <div
                  key={pt.date}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end"
                >
                  <div className="pointer-events-none absolute -top-9 z-10 hidden rounded-lg bg-[#242424] px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap text-[#FFD52E] shadow-md group-hover:block">
                    {pt.label}: {formatINR(pt.revenue)} ({pt.orders} ord)
                  </div>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-8 rounded-t-lg transition-all ${
                      pt.revenue > 0
                        ? "bg-gradient-to-t from-[#1677BB] to-[#2399DC]"
                        : "bg-[#DCEEF9]"
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[10px] font-semibold text-[#526071]">
            <span>{overview.revenueTrend[0]?.label}</span>
            <span>
              {
                overview.revenueTrend[
                  Math.floor(overview.revenueTrend.length / 2)
                ]?.label
              }
            </span>
            <span>
              {overview.revenueTrend[overview.revenueTrend.length - 1]?.label}
            </span>
          </div>
        </section>

        {/* Order Status Distribution */}
        <section className="rounded-3xl border-2 border-[#DCEEF9] bg-white p-6 shadow-xs lg:col-span-4">
          <h2 className="font-serif text-2xl font-bold text-[#242424]">
            Status Breakdown
          </h2>
          <p className="text-xs text-[#526071]">
            Distribution across all recorded orders
          </p>

          {overview.statusDistribution.length === 0 ? (
            <p className="mt-8 text-xs text-[#526071]">
              No orders recorded yet.
            </p>
          ) : (
            <ul className="mt-5 space-y-3.5">
              {overview.statusDistribution.map((slice, idx) => {
                const pct = Math.round((slice.count / totalDistOrders) * 100);
                const barColors = [
                  "bg-[#2399DC]",
                  "bg-[#FFD52E]",
                  "bg-[#10B981]",
                  "bg-[#EF3D45]",
                ];
                return (
                  <li key={slice.status} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#242424]">
                        {ORDER_STATUS_LABELS[slice.status]}
                      </span>
                      <span className="font-extrabold text-[#1677BB]">
                        {slice.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F8FB]">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Best Sellers + Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-3xl border-2 border-[#9BD6F7] bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-[#242424]">
              Best-Selling Products
            </h2>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1677BB] hover:underline"
            >
              <span>All Products</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {overview.bestSellers.length === 0 ? (
            <p className="mt-6 text-xs text-[#526071]">
              Best-selling products will populate automatically as orders are
              placed.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#DCEEF9]">
              {overview.bestSellers.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center gap-3.5 py-3"
                >
                  <div className="relative aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-lg border border-[#DCEEF9] bg-[#E8F5FC]">
                    <Image
                      src={item.productImage}
                      alt={item.productName}
                      fill
                      unoptimized={isDev}
                      sizes="44px"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#242424]">
                      {item.productName}
                    </p>
                    <p className="text-xs text-[#526071]">
                      {item.unitsSold} units sold
                    </p>
                  </div>
                  <p className="font-serif text-base font-extrabold text-[#1677BB]">
                    {formatINR(item.revenue)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border-2 border-[#FFE373] bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-[#242424]">
              Low-Stock Watchlist
            </h2>
            <Link
              href="/admin/inventory"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#B45309] hover:underline"
            >
              <Boxes className="h-3.5 w-3.5" />
              <span>Manage Stock</span>
            </Link>
          </div>

          {overview.lowStockProducts.length === 0 ? (
            <p className="mt-6 text-xs text-[#526071]">
              All products currently have healthy stock above{" "}
              {kpis.lowStockThreshold} units.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#DCEEF9]">
              {overview.lowStockProducts.map((p) => (
                <li key={p.id} className="flex items-center gap-3.5 py-3">
                  <div className="relative aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-lg border border-[#FFE373] bg-[#FFF5C7]">
                    <Image
                      src={p.image}
                      alt={p.name}
                      fill
                      unoptimized={isDev}
                      sizes="44px"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#242424]">
                      {p.name}
                    </p>
                    <p className="text-xs text-[#526071]">SKU: {p.sku}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      p.stock <= 0
                        ? "bg-[#FCE7E8] text-[#EF3D45]"
                        : "bg-[#FFF5C7] text-[#B45309]"
                    }`}
                  >
                    {p.stock <= 0 ? "Out of Stock" : `${p.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Orders + Recent Customer Registrations */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-3xl border-2 border-[#A7F3D0] bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-[#242424]">
              Recent Orders
            </h2>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#047857] hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {overview.recentOrders.length === 0 ? (
            <p className="mt-6 text-xs text-[#526071]">
              No customer orders placed yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#DCEEF9]">
              {overview.recentOrders.map((ord) => (
                <li
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/admin/orders/${encodeURIComponent(ord.orderNumber)}`}
                      className="font-mono font-bold text-[#1677BB] hover:underline"
                    >
                      {ord.orderNumber}
                    </Link>
                    <p className="text-[#526071]">
                      {ord.customerSnapshot.fullName} ·{" "}
                      {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={ord.orderStatus} />
                    <span className="font-serif text-base font-extrabold text-[#242424]">
                      {formatINR(ord.totalAmount)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border-2 border-[#FAC1C4] bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-[#242424]">
              Recent Customers
            </h2>
            <Link
              href="/admin/customers"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#EF3D45] hover:underline"
            >
              <span>Directory</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {overview.recentCustomers.length === 0 ? (
            <p className="mt-6 text-xs text-[#526071]">
              No registered customers yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#DCEEF9]">
              {overview.recentCustomers.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-2 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="truncate font-bold text-[#242424] hover:text-[#1677BB]"
                    >
                      {c.fullName}
                    </Link>
                    <p className="truncate text-[#526071]">{c.email}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#526071]">
                    {new Date(c.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
