"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { AdminCustomerDetail } from "@/types/admin";

interface AdminCustomerDetailClientProps {
  initialCustomer: AdminCustomerDetail;
}

export function AdminCustomerDetailClient({
  initialCustomer,
}: AdminCustomerDetailClientProps) {
  const [customer, setCustomer] =
    useState<AdminCustomerDetail>(initialCustomer);
  const [toggling, setToggling] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handleToggleAccount() {
    setToggling(true);
    setBanner(null);
    try {
      const next = !customer.isActive;
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: next }),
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
            : "Failed to update account status.",
        });
        return;
      }

      setCustomer((prev) => ({ ...prev, isActive: json.data.isActive }));
      setBanner({
        tone: "success",
        text: json.data.isActive
          ? "Account reactivated."
          : "Account deactivated and active sessions revoked.",
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while toggling customer status.",
      });
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-plum hover:text-aubergine"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Customers</span>
          </Link>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            {customer.fullName}
          </h1>
          <p className="mt-1 text-xs text-charcoal/65">
            Member since{" "}
            {new Date(customer.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            {customer.lastLoginAt
              ? ` · Last sign-in ${new Date(customer.lastLoginAt).toLocaleDateString("en-IN")}`
              : ""}
          </p>
        </div>

        <Button
          type="button"
          variant={customer.isActive ? "danger" : "primary"}
          size="sm"
          disabled={toggling}
          onClick={() => void handleToggleAccount()}
        >
          {toggling ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : customer.isActive ? (
            <>
              <ShieldOff className="h-4 w-4" />
              <span>Deactivate Account</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" />
              <span>Reactivate Account</span>
            </>
          )}
        </Button>
      </div>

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

      {/* Summary Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <p className="text-xs font-semibold tracking-wider text-charcoal/60 uppercase">
            Contact &amp; Access
          </p>
          <div className="mt-3 space-y-2 text-sm text-charcoal">
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-plum" />
              <span>{customer.email}</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-plum" />
              <span>
                {customer.phone ? `+91 ${customer.phone}` : "No phone saved"}
              </span>
            </p>
            <div className="pt-1">
              <span
                className={cn(
                  "inline-flex rounded-full px-3 py-0.5 text-xs font-semibold",
                  customer.isActive
                    ? "bg-sage/30 text-charcoal"
                    : "bg-error/15 text-error",
                )}
              >
                {customer.isActive ? "Active Customer" : "Deactivated"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <p className="text-xs font-semibold tracking-wider text-charcoal/60 uppercase">
            Total Orders Placed
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-aubergine">
            {customer.totalOrders}
          </p>
          <p className="mt-1 text-xs text-charcoal/60">
            Across all historical checkouts
          </p>
        </div>

        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <p className="text-xs font-semibold tracking-wider text-charcoal/60 uppercase">
            Net Order Value
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-aubergine">
            {formatINR(customer.totalSpent)}
          </p>
          <p className="mt-1 text-xs text-charcoal/60">
            Excludes cancelled orders
          </p>
        </div>
      </div>

      {/* Saved Addresses */}
      <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-plum" />
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Saved Shipping Addresses ({customer.savedAddresses.length})
          </h2>
        </div>

        {customer.savedAddresses.length === 0 ? (
          <p className="text-sm text-charcoal/65">
            No saved addresses on file yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {customer.savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className="rounded-2xl border border-blush/55 bg-white p-4 text-xs text-charcoal/85"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-aubergine">
                    {addr.fullName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-peach px-2 py-0.5 text-[10px] font-semibold text-plum uppercase">
                      {addr.addressType}
                    </span>
                    {addr.isDefault ? (
                      <span className="rounded-full bg-sage/30 px-2 py-0.5 text-[10px] font-semibold text-charcoal">
                        Default
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2">
                  {addr.houseNumberOrBuilding}, {addr.locality}
                </p>
                {addr.landmark ? <p>Landmark: {addr.landmark}</p> : null}
                <p>
                  {addr.city}, {addr.state} — {addr.pincode}
                </p>
                <p className="mt-1.5 text-charcoal/65">
                  Phone: +91 {addr.phoneNumber}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Order History */}
      <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-plum" />
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Order History ({customer.orders.length})
          </h2>
        </div>

        {customer.orders.length === 0 ? (
          <p className="text-sm text-charcoal/65">
            This customer has not placed any orders yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/45 text-[11px] font-semibold tracking-wider text-charcoal/65 uppercase">
                <tr>
                  <th className="py-3 pr-4">Order #</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Items</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="py-3 pl-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {customer.orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-aubergine">
                      {ord.orderNumber}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-charcoal/70">
                      {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-charcoal/75">
                      {ord.itemCount} {ord.itemCount === 1 ? "item" : "items"}
                    </td>
                    <td className="px-3 py-3.5">
                      <OrderStatusBadge status={ord.orderStatus} />
                    </td>
                    <td className="px-3 py-3.5">
                      <PaymentStatusBadge status={ord.paymentStatus} />
                    </td>
                    <td className="px-3 py-3.5 text-right font-serif text-base font-semibold text-aubergine">
                      {formatINR(ord.totalAmount)}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <Link
                        href={`/admin/orders/${encodeURIComponent(ord.orderNumber)}`}
                        className={buttonClasses({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
