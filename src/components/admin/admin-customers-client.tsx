"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { AdminCustomerRow } from "@/types/admin";

export interface AdminCustomersListData {
  customers: AdminCustomerRow[];
  summary: {
    totalCustomers: number;
    activeCustomers: number;
    inactiveCustomers: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface AdminCustomersClientProps {
  initialData: AdminCustomersListData;
}

export function AdminCustomersClient({
  initialData,
}: AdminCustomersClientProps) {
  const [data, setData] = useState<AdminCustomersListData>(initialData);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [loading, setLoading] = useState(false);
  const [confirmCustomer, setConfirmCustomer] =
    useState<AdminCustomerRow | null>(null);
  const [toggling, setToggling] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const fetchCustomers = useCallback(
    async (params: {
      page: number;
      search: string;
      status: "all" | "active" | "inactive";
    }) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(params.page));
        qs.set("limit", "20");
        qs.set("status", params.status);
        if (params.search.trim()) qs.set("search", params.search.trim());

        const res = await fetch(`/api/admin/customers?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<AdminCustomersListData>;
        if (res.ok && payload.success) {
          setData(payload.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    void fetchCustomers({
      page: 1,
      search: searchInput,
      status: statusFilter,
    });
  }

  async function handleConfirmStatusToggle() {
    if (!confirmCustomer) return;
    setToggling(true);
    setBanner(null);

    try {
      const nextStatus = !confirmCustomer.isActive;
      const res = await fetch(`/api/admin/customers/${confirmCustomer.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });
      const json = (await res.json()) as ApiResponse<{
        id: string;
        isActive: boolean;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not update customer status.",
        });
        return;
      }

      setBanner({
        tone: "success",
        text: nextStatus
          ? `Reactivated ${confirmCustomer.fullName}'s account.`
          : `Deactivated ${confirmCustomer.fullName}'s account and revoked active sessions.`,
      });
      setConfirmCustomer(null);
      await fetchCustomers({
        page: data.pagination.page,
        search: searchInput,
        status: statusFilter,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while updating customer account.",
      });
    } finally {
      setToggling(false);
    }
  }

  const { customers, summary, pagination } = data;

  return (
    <div className="space-y-7">
      <header>
        <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
          Clientele Directory
        </span>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
          Registered <span className="italic text-plum">Customers</span>
        </h1>
        <p className="mt-1 text-sm text-charcoal/75">
          View customer profiles, lifetime order history, saved delivery
          addresses, and account access status.
        </p>
      </header>

      {banner ? (
        <div
          role="status"
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/15 text-charcoal"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      {/* Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-charcoal/60 uppercase">
            Total Customers
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            {summary.totalCustomers}
          </p>
        </div>
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-plum uppercase">
            Active Accounts
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            {summary.activeCustomers}
          </p>
        </div>
        <div className="rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs">
          <p className="text-[11px] font-semibold tracking-wider text-error/80 uppercase">
            Deactivated
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            {summary.inactiveCustomers}
          </p>
        </div>
      </section>

      {/* Search & Filter */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:grid-cols-12 sm:p-5"
      >
        <div className="relative sm:col-span-7">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by customer name, email address, or phone..."
            className="w-full rounded-xl border border-blush/75 bg-white py-2.5 pr-3.5 pl-10 text-sm text-charcoal focus:border-plum focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value as "all" | "active" | "inactive";
              setStatusFilter(next);
              void fetchCustomers({
                page: 1,
                search: searchInput,
                status: next,
              });
            }}
            className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
          >
            <option value="all">All Accounts</option>
            <option value="active">Active Only</option>
            <option value="inactive">Deactivated Only</option>
          </select>
        </div>

        <div className="flex items-center gap-2 sm:col-span-2">
          <Button
            type="submit"
            size="sm"
            disabled={loading}
            className="flex-1 py-2.5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setStatusFilter("all");
              void fetchCustomers({ page: 1, search: "", status: "all" });
            }}
            title="Reset filters"
            className="rounded-full border border-blush/75 p-2.5 text-charcoal/70 hover:border-plum cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </form>

      {customers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No customers found"
          description="Registered storefront shoppers will appear here automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-4 py-4">Joined</th>
                  <th className="px-4 py-4">Orders</th>
                  <th className="px-4 py-4">Lifetime Spend</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {customers.map((cust) => {
                  const initials = `${cust.firstName.charAt(0)}${cust.lastName.charAt(0)}`.toUpperCase();
                  return (
                    <tr
                      key={cust.id}
                      className="transition-colors hover:bg-peach/20"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-peach font-serif text-sm font-semibold text-aubergine">
                            {initials}
                          </span>
                          <div>
                            <p className="font-medium text-aubergine">
                              {cust.fullName}
                            </p>
                            <p className="text-xs text-charcoal/65">
                              {cust.email}
                              {cust.phone ? ` · +91 ${cust.phone}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs text-charcoal/70">
                        {new Date(cust.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="px-4 py-4 font-semibold text-aubergine">
                        {cust.totalOrders}
                      </td>

                      <td className="px-4 py-4 font-serif text-base font-semibold text-aubergine">
                        {formatINR(cust.totalSpent)}
                      </td>

                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => setConfirmCustomer(cust)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                            cust.isActive
                              ? "bg-sage/30 text-charcoal hover:bg-sage/45"
                              : "bg-error/15 text-error hover:bg-error/25",
                          )}
                        >
                          {cust.isActive ? "Active" : "Deactivated"}
                        </button>
                      </td>

                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/admin/customers/${cust.id}`}
                          className={buttonClasses({
                            variant: "secondary",
                            size: "sm",
                          })}
                        >
                          <span>Profile</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-blush/45 bg-peach/30 px-6 py-3.5 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} customers)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchCustomers({
                      page: pagination.page - 1,
                      search: searchInput,
                      status: statusFilter,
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
                    void fetchCustomers({
                      page: pagination.page + 1,
                      search: searchInput,
                      status: statusFilter,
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

      {/* Confirm Account Status Toggle Modal */}
      {confirmCustomer ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-peach text-plum">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  {confirmCustomer.isActive
                    ? "Deactivate Customer Account?"
                    : "Reactivate Customer Account?"}
                </h2>
                <p className="mt-1 text-sm text-charcoal/75">
                  {confirmCustomer.isActive
                    ? `${confirmCustomer.fullName} (${confirmCustomer.email}) will be signed out of all active sessions and prevented from signing in until reactivated.`
                    : `${confirmCustomer.fullName} will regain normal sign-in and checkout access.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmCustomer(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={confirmCustomer.isActive ? "danger" : "primary"}
                size="sm"
                disabled={toggling}
                onClick={() => void handleConfirmStatusToggle()}
              >
                {toggling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : confirmCustomer.isActive ? (
                  "Deactivate Account"
                ) : (
                  "Reactivate Account"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
