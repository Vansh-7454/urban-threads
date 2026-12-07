import type { Metadata } from "next";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuth } from "@/lib/auth";
import { listCustomerReturns } from "@/lib/services/returns";
import { formatINR } from "@/lib/utils";
import {
  REFUND_STATUS_LABELS,
  RETURN_REASON_LABELS,
  RETURN_STATUS_LABELS,
} from "@/types/phase11";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Returns & Replacements",
  description: "Track your URBAN THREADS return and size replacement requests.",
};

export default async function AccountReturnsPage() {
  const user = await requireAuth("/account/returns");
  const returns = await listCustomerReturns(user.id);

  return (
    <AccountShell
      user={user}
      title="Returns & Exchanges"
      subtitle="Monitor approval status, pickup progress, and manual COD/UPI refund tracking within 14 days of delivery."
    >
      {returns.length === 0 ? (
        <EmptyState
          icon={<RotateCcw className="h-5 w-5" />}
          title="No return or replacement requests yet"
          description="Delivered orders within 14 days can be opened for return or size replacement directly from the order detail page."
          actionLabel="View My Orders"
          actionHref="/account/orders"
        />
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => (
            <article
              key={ret.id}
              className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-blush/45 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-semibold text-aubergine">
                      {ret.returnNumber}
                    </span>
                    <span className="rounded-full bg-peach px-2.5 py-0.5 text-[11px] font-semibold text-plum">
                      {ret.requestType}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-charcoal/70">
                    Order{" "}
                    <Link
                      href={`/account/orders/${encodeURIComponent(ret.orderNumber)}`}
                      className="font-mono font-medium text-plum underline underline-offset-2"
                    >
                      {ret.orderNumber}
                    </Link>{" "}
                    · Submitted{" "}
                    {new Date(ret.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>

                <div className="text-right">
                  <span className="inline-block rounded-full border border-plum/30 bg-peach/50 px-3 py-1 text-xs font-semibold text-aubergine">
                    {RETURN_STATUS_LABELS[ret.status]}
                  </span>
                  <p className="mt-1 text-[11px] text-charcoal/70">
                    {REFUND_STATUS_LABELS[ret.refundStatus]}
                    {ret.requestedAmount > 0
                      ? ` · ${formatINR(ret.requestedAmount)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <p className="text-charcoal/80">
                  <strong>Reason:</strong> {RETURN_REASON_LABELS[ret.reasonCategory]} —{" "}
                  {ret.reasonDetails}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ret.items.map((item, idx) => (
                    <span
                      key={`${item.productId}-${idx}`}
                      className="rounded-xl border border-blush/60 bg-peach/25 px-3 py-1.5 text-xs text-charcoal"
                    >
                      {item.productName} ({item.selectedSize} · {item.selectedColor}) ×{" "}
                      {item.quantity}
                    </span>
                  ))}
                </div>
                {ret.adminNotes ? (
                  <p className="rounded-xl border-l-2 border-plum bg-peach/30 px-3 py-2 text-xs text-aubergine">
                    <strong>Studio Note:</strong> {ret.adminNotes}
                  </p>
                ) : null}
                {ret.refundMethodNote ? (
                  <p className="text-[11px] font-medium text-plum">
                    Refund Reference: {ret.refundMethodNote}
                  </p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
