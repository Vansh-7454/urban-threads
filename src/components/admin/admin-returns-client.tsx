"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  REFUND_STATUS_LABELS,
  RETURN_REASON_LABELS,
  RETURN_STATUS_LABELS,
  type ReturnStatus,
  type SerializedReturnRequest,
} from "@/types/phase11";

const SIMPLE_RETURN_OPTIONS: Array<{ value: ReturnStatus; label: string }> = [
  { value: "REQUESTED", label: "Requested" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CLOSED", label: "Completed" },
];

interface AdminReturnsClientProps {
  initialReturns: SerializedReturnRequest[];
}

export function AdminReturnsClient({
  initialReturns,
}: AdminReturnsClientProps) {
  const [returns, setReturns] =
    useState<SerializedReturnRequest[]>(initialReturns);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<ReturnStatus>("APPROVED");
  const [adminNotes, setAdminNotes] = useState("");
  const [refundMethodNote, setRefundMethodNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const visibleReturns =
    statusFilter === "ALL"
      ? returns
      : returns.filter((r) => r.status === statusFilter);

  function startEdit(ret: SerializedReturnRequest) {
    setEditingId(ret.id);
    setNextStatus(ret.status);
    setAdminNotes(ret.adminNotes ?? "");
    setRefundMethodNote(ret.refundMethodNote ?? "");
    setBanner(null);
  }

  async function handleSaveUpdate(id: string) {
    if (saving) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/returns/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          adminNotes: adminNotes.trim() || null,
          refundMethodNote: refundMethodNote.trim() || null,
        }),
      });
      const json = (await res.json()) as ApiResponse<{
        returnRequest: SerializedReturnRequest;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not update return request.",
        });
        return;
      }

      setReturns((prev) =>
        prev.map((r) => (r.id === id ? json.data.returnRequest : r)),
      );
      setEditingId(null);
      setBanner({
        tone: "success",
        text: `Updated ${json.data.returnRequest.returnNumber} to ${RETURN_STATUS_LABELS[json.data.returnRequest.status]}.`,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error updating return request.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Post-Delivery Operations
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Returns, Replacements &amp; Manual COD Refunds
          </h1>
          <p className="text-xs text-charcoal/70">
            All orders are Cash on Delivery; refunds must only be marked recorded after actual manual UPI/Bank payout confirmation.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-blush/80 bg-ivory px-3 py-2 text-xs font-medium text-charcoal"
        >
          <option value="ALL">All Statuses ({returns.length})</option>
          {SIMPLE_RETURN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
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

      {visibleReturns.length === 0 ? (
        <EmptyState
          icon={<RotateCcw className="h-5 w-5" />}
          title="No matching return or replacement requests"
          description="Customer-submitted return and replacement requests will appear here for studio review."
        />
      ) : (
        <div className="space-y-4">
          {visibleReturns.map((ret) => {
            const isEditing = editingId === ret.id;
            return (
              <article
                key={ret.id}
                className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-semibold text-aubergine">
                        {ret.returnNumber}
                      </span>
                      <span className="rounded-full bg-peach px-2.5 py-0.5 text-[11px] font-semibold text-plum">
                        {ret.requestType}
                      </span>
                      <span className="rounded-full border border-plum/30 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-aubergine">
                        {RETURN_STATUS_LABELS[ret.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-charcoal/75">
                      Customer: <strong>{ret.customerSnapshot.fullName}</strong>{" "}
                      ({ret.customerSnapshot.email}) · Order{" "}
                      <Link
                        href={`/admin/orders/${encodeURIComponent(ret.orderNumber)}`}
                        className="font-mono font-semibold text-plum underline"
                      >
                        {ret.orderNumber}
                      </Link>
                    </p>
                  </div>

                  <div className="text-right text-xs">
                    <p className="font-semibold text-aubergine">
                      {REFUND_STATUS_LABELS[ret.refundStatus]}
                    </p>
                    {ret.requestedAmount > 0 ? (
                      <p className="text-plum font-semibold">
                        Est. Refund: {formatINR(ret.requestedAmount)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <p className="text-charcoal/80">
                    <strong>Reason:</strong>{" "}
                    {RETURN_REASON_LABELS[ret.reasonCategory]} —{" "}
                    {ret.reasonDetails}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ret.items.map((item, idx) => (
                      <span
                        key={`${item.productId}-${idx}`}
                        className="rounded-xl bg-peach/30 px-3 py-1 text-charcoal"
                      >
                        {item.productName} ({item.selectedSize} /{" "}
                        {item.selectedColor}) × {item.quantity}
                      </span>
                    ))}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-4 space-y-3 rounded-2xl border border-blush/70 bg-peach/25 p-4 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="font-semibold text-charcoal/75 uppercase">
                          Update Status
                        </span>
                        <select
                          value={nextStatus}
                          onChange={(e) =>
                            setNextStatus(e.target.value as ReturnStatus)
                          }
                          className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                        >
                          {SIMPLE_RETURN_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="font-semibold text-charcoal/75 uppercase">
                          Refund / UPI Reference (Optional)
                        </span>
                        <input
                          type="text"
                          value={refundMethodNote}
                          onChange={(e) => setRefundMethodNote(e.target.value)}
                          placeholder="e.g. UPI Ref #UTR839201491 via HDFC"
                          className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-semibold text-charcoal/75 uppercase">
                        Studio Review Note (Visible to Customer)
                      </span>
                      <textarea
                        rows={2}
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                      />
                    </label>

                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={saving}
                        onClick={() => void handleSaveUpdate(ret.id)}
                      >
                        {saving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Save Review Update"
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex justify-end border-t border-blush/40 pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => startEdit(ret)}
                    >
                      Review / Update Status
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
