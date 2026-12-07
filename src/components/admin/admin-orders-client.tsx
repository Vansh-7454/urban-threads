"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminOrderListResult } from "@/lib/services/orders";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  SHIPPING_FILTER_VALUES,
  type ShippingFilterValue,
} from "@/lib/validators/order";
import {
  ORDER_STATUS_LABELS,
  PRIMARY_ORDER_STATUSES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
} from "@/types/order";

const SHIPPING_FILTER_LABELS: Record<ShippingFilterValue, string> = {
  ALL: "All Shipments",
  NEEDS_SHIPMENT: "Needs Shipment / Tracking",
  HAS_TRACKING: "Has Tracking / AWB",
  DELAYED: "Delayed Dispatch / ETA",
  SHIPROCKET: "Shiprocket Provider",
  MANUAL: "Manual Courier",
};

type AdminOrderSort = "newest" | "oldest" | "total-desc" | "total-asc";

interface AdminOrdersClientProps {
  initialData: AdminOrderListResult;
  initialSearch?: string;
  initialShippingFilter?: ShippingFilterValue;
}

export function AdminOrdersClient({
  initialData,
  initialSearch = "",
  initialShippingFilter = "ALL",
}: AdminOrdersClientProps) {
  const [data, setData] = useState<AdminOrderListResult>(initialData);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | "">(
    "",
  );
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    PaymentStatus | ""
  >("");
  const [shippingFilter, setShippingFilter] =
    useState<ShippingFilterValue>(initialShippingFilter);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<AdminOrderSort>("newest");
  const [loading, setLoading] = useState(false);

  const fetchOrders = useCallback(
    async (params: {
      page: number;
      search: string;
      orderStatus: string;
      paymentStatus: string;
      shippingFilter?: ShippingFilterValue;
      dateFrom: string;
      dateTo: string;
      sort: AdminOrderSort;
    }) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(params.page));
        qs.set("limit", "20");
        qs.set("sort", params.sort);
        if (params.search.trim()) qs.set("search", params.search.trim());
        if (params.orderStatus) qs.set("orderStatus", params.orderStatus);
        if (params.paymentStatus) qs.set("paymentStatus", params.paymentStatus);
        if (params.shippingFilter && params.shippingFilter !== "ALL") {
          qs.set("shippingFilter", params.shippingFilter);
        }
        if (params.dateFrom) qs.set("dateFrom", params.dateFrom);
        if (params.dateTo) qs.set("dateTo", params.dateTo);

        const res = await fetch(`/api/admin/orders?${qs.toString()}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<AdminOrderListResult>;

        if (res.ok && payload.success) {
          setData(payload.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  function handleFilterSubmit(event: FormEvent) {
    event.preventDefault();
    void fetchOrders({
      page: 1,
      search: searchInput,
      orderStatus: orderStatusFilter,
      paymentStatus: paymentStatusFilter,
      shippingFilter,
      dateFrom,
      dateTo,
      sort,
    });
  }

  function handleResetFilters() {
    setSearchInput("");
    setOrderStatusFilter("");
    setPaymentStatusFilter("");
    setShippingFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
    void fetchOrders({
      page: 1,
      search: "",
      orderStatus: "",
      paymentStatus: "",
      shippingFilter: "ALL",
      dateFrom: "",
      dateTo: "",
      sort: "newest",
    });
  }

  const { metrics, orders, pagination } = data;

  return (
    <div className="space-y-7">
      <header>
        <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
          Fulfillment &amp; Operations
        </span>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
          Customer <span className="italic text-plum">Orders</span>
        </h1>
        <p className="mt-1 text-sm text-charcoal/75">
          Search orders, filter by date and fulfillment status, attach courier
          tracking, and record COD collections.
        </p>
      </header>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-charcoal/60 uppercase">
            Total Orders
          </p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-aubergine">
            {metrics.totalOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-plum uppercase">
            Active / Open
          </p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-aubergine">
            {metrics.activeOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-caramel uppercase">
            Pending COD
          </p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-aubergine">
            {metrics.pendingCodOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-charcoal/65 uppercase">
            Delivered
          </p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-aubergine">
            {metrics.deliveredOrders}
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:col-span-1">
          <p className="text-[11px] font-semibold tracking-wider text-error/80 uppercase">
            Cancelled
          </p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-aubergine">
            {metrics.cancelledOrders}
          </p>
        </div>
      </section>

      {/* Search, Date Range & Sort Filters */}
      <form
        onSubmit={handleFilterSubmit}
        className="space-y-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search order #, customer name, email, phone, PIN..."
              aria-label="Search orders"
              className="w-full rounded-xl border border-blush/75 bg-white py-2.5 pr-3.5 pl-10 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={orderStatusFilter}
              aria-label="Filter by order status"
              onChange={(e) => {
                const next = e.target.value as OrderStatus | "";
                setOrderStatusFilter(next);
                void fetchOrders({
                  page: 1,
                  search: searchInput,
                  orderStatus: next,
                  paymentStatus: paymentStatusFilter,
                  shippingFilter,
                  dateFrom,
                  dateTo,
                  sort,
                });
              }}
              className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
            >
              <option value="">All Order Statuses</option>
              {PRIMARY_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={paymentStatusFilter}
              aria-label="Filter by payment status"
              onChange={(e) => {
                const next = e.target.value as PaymentStatus | "";
                setPaymentStatusFilter(next);
                void fetchOrders({
                  page: 1,
                  search: searchInput,
                  orderStatus: orderStatusFilter,
                  paymentStatus: next,
                  shippingFilter,
                  dateFrom,
                  dateTo,
                  sort,
                });
              }}
              className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
            >
              <option value="">All Payments</option>
              {PAYMENT_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {PAYMENT_STATUS_LABELS[ps]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={sort}
              aria-label="Sort orders"
              onChange={(e) => {
                const nextSort = e.target.value as AdminOrderSort;
                setSort(nextSort);
                void fetchOrders({
                  page: 1,
                  search: searchInput,
                  orderStatus: orderStatusFilter,
                  paymentStatus: paymentStatusFilter,
                  shippingFilter,
                  dateFrom,
                  dateTo,
                  sort: nextSort,
                });
              }}
              className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="total-desc">Highest Total</option>
              <option value="total-asc">Lowest Total</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-blush/35 pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-charcoal/70">
              <Calendar className="h-3.5 w-3.5 text-plum" />
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-blush/75 bg-white px-2.5 py-1.5 text-xs text-charcoal focus:border-plum focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-charcoal/70">
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-blush/75 bg-white px-2.5 py-1.5 text-xs text-charcoal focus:border-plum focus:outline-none"
              />
            </label>
            <select
              value={shippingFilter}
              aria-label="Filter by shipment status"
              onChange={(e) => {
                const next = e.target.value as ShippingFilterValue;
                setShippingFilter(next);
                void fetchOrders({
                  page: 1,
                  search: searchInput,
                  orderStatus: orderStatusFilter,
                  paymentStatus: paymentStatusFilter,
                  shippingFilter: next,
                  dateFrom,
                  dateTo,
                  sort,
                });
              }}
              className="rounded-lg border border-blush/75 bg-white px-2.5 py-1.5 text-xs text-charcoal focus:border-plum focus:outline-none"
            >
              {SHIPPING_FILTER_VALUES.map((sf) => (
                <option key={sf} value={sf}>
                  {SHIPPING_FILTER_LABELS[sf]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Apply Filters"
              )}
            </Button>
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset filters"
              aria-label="Reset filters"
              className="inline-flex items-center gap-1.5 rounded-full border border-blush/75 px-3 py-2 text-xs font-medium text-charcoal/70 transition-colors hover:border-plum hover:text-aubergine cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </form>

      {/* Orders Table / Mobile Cards */}
      {orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No matching orders found"
          description="Customer orders placed through checkout will appear here automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-6 py-4">Order</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Order Status</th>
                  <th className="px-6 py-4">COD Payment</th>
                  <th className="px-6 py-4 text-right">Total</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {orders.map((order) => {
                  const dateStr = new Date(order.createdAt).toLocaleDateString(
                    "en-IN",
                    {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    },
                  );
                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-peach/25"
                    >
                      <td className="px-6 py-4">
                        <p className="font-mono text-xs font-semibold text-aubergine">
                          {order.orderNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-charcoal/65">
                          {order.itemCount}{" "}
                          {order.itemCount === 1 ? "item" : "items"}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-charcoal">
                          {order.customerSnapshot.fullName}
                        </p>
                        <p className="text-xs text-charcoal/65">
                          {order.customerSnapshot.email} · +91{" "}
                          {order.shippingAddressSnapshot.phoneNumber}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs text-charcoal/75">
                        {dateStr}
                      </td>
                      <td className="px-6 py-4">
                        <OrderStatusBadge status={order.orderStatus} />
                      </td>
                      <td className="px-6 py-4">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-6 py-4 text-right font-serif text-lg font-semibold text-aubergine">
                        {formatINR(order.totalAmount)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                          className={buttonClasses({
                            variant: "secondary",
                            size: "sm",
                          })}
                        >
                          <span>Manage</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Cards */}
          <ul className="divide-y divide-blush/40 lg:hidden">
            {orders.map((order) => {
              const dateStr = new Date(order.createdAt).toLocaleDateString(
                "en-IN",
                {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                },
              );
              return (
                <li key={order.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-aubergine">
                      {order.orderNumber}
                    </span>
                    <OrderStatusBadge status={order.orderStatus} />
                  </div>

                  <div className="text-xs text-charcoal/80">
                    <p className="font-medium text-charcoal">
                      {order.customerSnapshot.fullName}
                    </p>
                    <p>{order.customerSnapshot.email}</p>
                    <p className="mt-1 text-charcoal/65">
                      {dateStr} · {order.itemCount}{" "}
                      {order.itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div>
                      <p className="font-serif text-xl font-semibold text-aubergine">
                        {formatINR(order.totalAmount)}
                      </p>
                      <PaymentStatusBadge
                        status={order.paymentStatus}
                        className="mt-1"
                      />
                    </div>

                    <Link
                      href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                      className={buttonClasses({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <span>Manage</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-blush/45 bg-peach/30 px-6 py-3.5 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} orders)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchOrders({
                      page: pagination.page - 1,
                      search: searchInput,
                      orderStatus: orderStatusFilter,
                      paymentStatus: paymentStatusFilter,
                      shippingFilter,
                      dateFrom,
                      dateTo,
                      sort,
                    })
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    pagination.page >= pagination.totalPages || loading
                  }
                  onClick={() =>
                    void fetchOrders({
                      page: pagination.page + 1,
                      search: searchInput,
                      orderStatus: orderStatusFilter,
                      paymentStatus: paymentStatusFilter,
                      shippingFilter,
                      dateFrom,
                      dateTo,
                      sort,
                    })
                  }
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
