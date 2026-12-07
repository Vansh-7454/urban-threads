import { Check, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/types/order";

const STATUS_STYLES: Record<OrderStatus, string> = {
  PLACED: "border-blush bg-peach text-aubergine",
  CONFIRMED: "border-plum/35 bg-mauve/25 text-aubergine",
  PROCESSING: "border-plum/35 bg-mauve/25 text-aubergine",
  PACKED: "border-caramel/40 bg-sand text-charcoal",
  SHIPPED: "border-plum/50 bg-plum/15 text-plum",
  OUT_FOR_DELIVERY: "border-caramel/55 bg-caramel/15 text-aubergine",
  DELIVERED: "border-sage/75 bg-sage/25 text-aubergine",
  CANCELLED: "border-error/35 bg-error/10 text-error",
};

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  PENDING: "border-blush bg-ivory text-charcoal",
  PAID: "border-sage/75 bg-sage/25 text-aubergine",
  FAILED: "border-error/35 bg-error/10 text-error",
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-semibold tracking-[0.1em] uppercase",
        STATUS_STYLES[status],
        className,
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase",
        PAYMENT_STYLES[status],
        className,
      )}
    >
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}

const PROGRESS_STEPS: Array<{ status: OrderStatus; shortLabel: string }> = [
  { status: "PLACED", shortLabel: "Placed" },
  { status: "CONFIRMED", shortLabel: "Confirmed" },
  { status: "PROCESSING", shortLabel: "Processing" },
  { status: "PACKED", shortLabel: "Packed" },
  { status: "SHIPPED", shortLabel: "Shipped" },
  { status: "OUT_FOR_DELIVERY", shortLabel: "Out for Delivery" },
  { status: "DELIVERED", shortLabel: "Delivered" },
];

export function OrderProgressTimeline({
  currentStatus,
  cancellationReason,
}: {
  currentStatus: OrderStatus;
  cancellationReason?: string | null;
}) {
  if (currentStatus === "CANCELLED") {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-error/35 bg-error/8 p-4 text-xs leading-relaxed text-error">
        <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold uppercase tracking-wider">
            Order Cancelled
          </p>
          <p className="mt-0.5 text-charcoal/80">
            {cancellationReason
              ? `Reason: ${cancellationReason}`
              : "This order was cancelled and reserved stock has been returned to inventory."}
          </p>
        </div>
      </div>
    );
  }

  const currentIndex = PROGRESS_STEPS.findIndex(
    (step) => step.status === currentStatus,
  );

  return (
    <ol
      aria-label="Order fulfillment progress"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
    >
      {PROGRESS_STEPS.map((step, idx) => {
        const isDone = idx <= currentIndex;
        const isActive = idx === currentIndex;

        return (
          <li
            key={step.status}
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs transition-colors",
              isActive
                ? "border-plum bg-peach/65 font-semibold text-aubergine"
                : isDone
                  ? "border-sage/65 bg-sage/15 font-medium text-aubergine"
                  : "border-blush/45 bg-ivory text-charcoal/45",
            )}
          >
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px]",
                isActive
                  ? "bg-plum text-ivory"
                  : isDone
                    ? "bg-aubergine text-ivory"
                    : "border border-blush bg-ivory text-charcoal/45",
              )}
            >
              {isDone ? <Check className="h-3 w-3" /> : idx + 1}
            </span>
            <span className="truncate">{step.shortLabel}</span>
          </li>
        );
      })}
    </ol>
  );
}
