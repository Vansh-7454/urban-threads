"use client";

import { useState, type FormEvent } from "react";
import {
  Loader2,
  Pencil,
  Plus,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { CouponDiscountType, SerializedCoupon } from "@/types/admin";

interface AdminCouponsClientProps {
  initialCoupons: SerializedCoupon[];
}

function toDateInputValue(iso: string): string {
  return iso.slice(0, 10);
}

export function AdminCouponsClient({
  initialCoupons,
}: AdminCouponsClientProps) {
  const [coupons, setCoupons] = useState<SerializedCoupon[]>(initialCoupons);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<SerializedCoupon | null>(
    null,
  );
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] =
    useState<CouponDiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderValue, setMinOrderValue] = useState("1500");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("500");
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [expiryDate, setExpiryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [usageLimit, setUsageLimit] = useState("");
  const [perCustomerLimit, setPerCustomerLimit] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function refreshCoupons() {
    const res = await fetch("/api/admin/coupons", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const json = (await res.json()) as ApiResponse<{
      coupons: SerializedCoupon[];
    }>;
    if (res.ok && json.success) {
      setCoupons(json.data.coupons);
    }
  }

  function openCreateModal() {
    const today = new Date();
    const nextMonth = new Date();
    nextMonth.setDate(today.getDate() + 30);

    setEditingCoupon(null);
    setCode("");
    setDescription("");
    setDiscountType("PERCENTAGE");
    setDiscountValue("10");
    setMinOrderValue("1500");
    setMaxDiscountAmount("500");
    setStartDate(today.toISOString().slice(0, 10));
    setExpiryDate(nextMonth.toISOString().slice(0, 10));
    setUsageLimit("");
    setPerCustomerLimit("1");
    setIsActive(true);
    setModalOpen(true);
  }

  function openEditModal(c: SerializedCoupon) {
    setEditingCoupon(c);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setMinOrderValue(String(c.minOrderValue));
    setMaxDiscountAmount(
      c.maxDiscountAmount !== null ? String(c.maxDiscountAmount) : "",
    );
    setStartDate(toDateInputValue(c.startDate));
    setExpiryDate(toDateInputValue(c.expiryDate));
    setUsageLimit(c.usageLimit !== null ? String(c.usageLimit) : "");
    setPerCustomerLimit(String(c.perCustomerLimit));
    setIsActive(c.isActive);
    setModalOpen(true);
  }

  async function handleSaveCoupon(event: FormEvent) {
    event.preventDefault();
    setBanner(null);
    setSaving(true);

    try {
      const startIso = new Date(`${startDate}T00:00:00.000Z`).toISOString();
      const expiryIso = new Date(`${expiryDate}T23:59:59.999Z`).toISOString();

      const sharedFields = {
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        minOrderValue: Math.max(0, Number(minOrderValue) || 0),
        maxDiscountAmount: maxDiscountAmount.trim()
          ? Number(maxDiscountAmount)
          : null,
        startDate: startIso,
        expiryDate: expiryIso,
        usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
        perCustomerLimit: Math.max(1, Number(perCustomerLimit) || 1),
        isActive,
      };

      const endpoint = editingCoupon
        ? `/api/admin/coupons/${editingCoupon.id}`
        : "/api/admin/coupons";
      const method = editingCoupon ? "PATCH" : "POST";
      const body = editingCoupon
        ? sharedFields
        : { code: code.trim().toUpperCase(), ...sharedFields };

      const res = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as ApiResponse<{
        coupon: SerializedCoupon;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Failed to save coupon.",
        });
        return;
      }

      setModalOpen(false);
      await refreshCoupons();
      setBanner({
        tone: "success",
        text: editingCoupon
          ? `Updated coupon ${json.data.coupon.code}.`
          : `Created coupon ${json.data.coupon.code}.`,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while saving coupon.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(c: SerializedCoupon) {
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      const json = (await res.json()) as ApiResponse<{
        coupon: SerializedCoupon;
      }>;
      if (res.ok && json.success) {
        setCoupons((prev) =>
          prev.map((item) => (item.id === c.id ? json.data.coupon : item)),
        );
      } else if (!json.success) {
        setBanner({ tone: "error", text: json.error.message });
      }
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while updating coupon status.",
      });
    }
  }

  async function handleDeleteCoupon(c: SerializedCoupon) {
    setDeletingId(c.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = (await res.json()) as ApiResponse<{ deletedId: string }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not delete coupon.",
        });
        return;
      }

      setCoupons((prev) => prev.filter((item) => item.id !== c.id));
      setBanner({
        tone: "success",
        text: `Deleted coupon ${c.code}.`,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while deleting coupon.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
            Promotions &amp; Incentives
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            Coupons &amp; <span className="italic text-plum">Discounts</span>
          </h1>
          <p className="mt-1 text-sm text-charcoal/75">
            Configure percentage or flat INR promotional codes validated
            server-side during customer checkout.
          </p>
        </div>

        <Button type="button" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Create Coupon</span>
        </Button>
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

      {coupons.length === 0 ? (
        <EmptyState
          icon={<TicketPercent className="h-5 w-5" />}
          title="No coupons created yet"
          description="Create promotional codes for seasonal edits or first-time shoppers."
          actionLabel="Create First Coupon"
          onAction={openCreateModal}
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-6 py-4">Code</th>
                  <th className="px-4 py-4">Benefit</th>
                  <th className="px-4 py-4">Min Order</th>
                  <th className="px-4 py-4">Validity</th>
                  <th className="px-4 py-4">Usage</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {coupons.map((c) => (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-peach/20"
                  >
                    <td className="px-6 py-4">
                      <span className="inline-block rounded-lg border border-plum/35 bg-peach/65 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-aubergine">
                        {c.code}
                      </span>
                      <p className="mt-1 max-w-xs text-xs text-charcoal/65">
                        {c.description}
                      </p>
                    </td>

                    <td className="px-4 py-4 font-medium text-aubergine">
                      {c.discountType === "PERCENTAGE"
                        ? `${c.discountValue}% OFF`
                        : `${formatINR(c.discountValue)} OFF`}
                      {c.maxDiscountAmount ? (
                        <p className="text-[11px] text-charcoal/55">
                          Up to {formatINR(c.maxDiscountAmount)}
                        </p>
                      ) : null}
                    </td>

                    <td className="px-4 py-4 text-xs text-charcoal/80">
                      {c.minOrderValue > 0
                        ? formatINR(c.minOrderValue)
                        : "No minimum"}
                    </td>

                    <td className="px-4 py-4 text-xs text-charcoal/75">
                      {new Date(c.startDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      –{" "}
                      {new Date(c.expiryDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>

                    <td className="px-4 py-4 text-xs text-charcoal/80">
                      <strong className="text-aubergine">{c.usedCount}</strong>
                      {c.usageLimit ? ` / ${c.usageLimit}` : " / ∞"}
                      <p className="text-[11px] text-charcoal/55">
                        {c.perCustomerLimit}/customer
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      {c.isExpired ? (
                        <span className="rounded-full bg-error/15 px-3 py-1 text-xs font-semibold text-error">
                          Expired
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(c)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                            c.isActive
                              ? "bg-sage/30 text-charcoal hover:bg-sage/45"
                              : "bg-charcoal/10 text-charcoal/60 hover:bg-charcoal/20",
                          )}
                        >
                          {c.isActive ? "Active" : "Paused"}
                        </button>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit coupon"
                          className="rounded-xl border border-blush/70 p-2 text-charcoal/75 hover:border-plum hover:text-aubergine cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => void handleDeleteCoupon(c)}
                          title="Delete unused or expired coupon"
                          className="rounded-xl border border-blush/70 p-2 text-error/80 hover:border-error hover:bg-error/10 cursor-pointer disabled:opacity-45"
                        >
                          {deletingId === c.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveCoupon}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-aubergine">
                {editingCoupon
                  ? `Edit ${editingCoupon.code}`
                  : "Create Promotional Coupon"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-charcoal/65 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Coupon Code *
                </span>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingCoupon)}
                  minLength={3}
                  maxLength={24}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SHOWROOM10"
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 font-mono text-sm uppercase disabled:bg-peach/35"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Discount Type *
                </span>
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as CouponDiscountType)
                  }
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Flat Amount (₹ INR)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Description *
              </span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="10% off orders above ₹1,500"
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  {discountType === "PERCENTAGE"
                    ? "Percent (1–90%) *"
                    : "Amount (₹) *"}
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  max={discountType === "PERCENTAGE" ? 90 : 50000}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Min Order (₹)
                </span>
                <input
                  type="number"
                  min={0}
                  value={minOrderValue}
                  onChange={(e) => setMinOrderValue(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Max Cap (₹ Opt.)
                </span>
                <input
                  type="number"
                  min={1}
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Start Date *
                </span>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Expiry Date *
                </span>
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Global Usage Limit (Opt.)
                </span>
                <input
                  type="number"
                  min={1}
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Per-Customer Limit *
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={perCustomerLimit}
                  onChange={(e) => setPerCustomerLimit(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-sm text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
              <span>Coupon is active and redeemable at checkout</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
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
                ) : editingCoupon ? (
                  "Save Changes"
                ) : (
                  "Create Coupon"
                )}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
