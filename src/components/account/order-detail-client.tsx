"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Printer,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import {
  OrderProgressTimeline,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  ORDER_STATUS_LABELS,
  type SerializedCustomerOrder,
} from "@/types/order";
import {
  REFUND_STATUS_LABELS,
  RETURN_REASON_CATEGORIES,
  RETURN_REASON_LABELS,
  RETURN_STATUS_LABELS,
  type ReturnReasonCategory,
  type ReturnRequestType,
  type SerializedReturnRequest,
} from "@/types/phase11";

interface OrderDetailClientProps {
  initialOrder: SerializedCustomerOrder;
}

export function OrderDetailClient({ initialOrder }: OrderDetailClientProps) {
  const router = useRouter();
  const [order, setOrder] = useState<SerializedCustomerOrder>(initialOrder);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const [existingReturns, setExistingReturns] = useState<
    SerializedReturnRequest[]
  >([]);
  const [returnOpen, setReturnOpen] = useState(false);
  const [requestType, setRequestType] = useState<ReturnRequestType>("RETURN");
  const [reasonCategory, setReasonCategory] =
    useState<ReturnReasonCategory>("SIZE_FIT_ISSUE");
  const [reasonDetails, setReasonDetails] = useState("");
  const [selectedItemQty, setSelectedItemQty] = useState<Record<string, number>>(
    {},
  );
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const isDev = process.env.NODE_ENV === "development";

  const fetchOrderReturns = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.orderNumber)}/return`,
        { credentials: "same-origin", cache: "no-store" },
      );
      if (!res.ok) return;
      const json = (await res.json()) as ApiResponse<{
        returns: SerializedReturnRequest[];
      }>;
      if (json.success) {
        setExistingReturns(json.data.returns);
      }
    } catch {
      // Ignore background return fetch error
    }
  }, [order.orderNumber]);

  useEffect(() => {
    if (order.orderStatus === "DELIVERED") {
      void fetchOrderReturns();
    }
  }, [order.orderStatus, fetchOrderReturns]);

  async function handleSubmitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (submittingReturn) return;

    const chosenItems = order.items
      .map((item, idx) => {
        const key = `${item.productId}::${item.selectedSize}::${item.selectedColor}::${idx}`;
        const qty = selectedItemQty[key] ?? 0;
        return qty > 0
          ? {
              productId: item.productId,
              selectedSize: item.selectedSize,
              selectedColor: item.selectedColor,
              quantity: qty,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (chosenItems.length === 0) {
      setFeedback({
        tone: "error",
        message: "Select at least one item quantity to return or replace.",
      });
      return;
    }

    setSubmittingReturn(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.orderNumber)}/return`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestType,
            reasonCategory,
            reasonDetails: reasonDetails.trim(),
            items: chosenItems,
          }),
        },
      );
      const json = (await res.json()) as ApiResponse<{
        returnRequest: SerializedReturnRequest;
      }>;
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          message: !json.success
            ? json.error.message
            : "Could not submit your request.",
        });
        return;
      }

      setExistingReturns((prev) => [json.data.returnRequest, ...prev]);
      setReturnOpen(false);
      setReasonDetails("");
      setSelectedItemQty({});
      setFeedback({
        tone: "success",
        message: `${requestType === "REPLACEMENT" ? "Replacement" : "Return"} request ${json.data.returnRequest.returnNumber} submitted for review.`,
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while submitting your request.",
      });
    } finally {
      setSubmittingReturn(false);
    }
  }

  async function handleConfirmCancel() {
    if (cancelling) return;
    setCancelling(true);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.orderNumber)}/cancel`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason: cancelReason.trim() || null,
          }),
        },
      );

      const payload = (await res.json()) as ApiResponse<{
        order: SerializedCustomerOrder;
      }>;

      if (!res.ok || !payload.success) {
        setFeedback({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to cancel this order right now.",
        });
        return;
      }

      setOrder(payload.data.order);
      setConfirmCancelOpen(false);
      setFeedback({
        tone: "success",
        message: "Your order has been cancelled.",
      });
      router.refresh();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while cancelling order. Please try again.",
      });
    } finally {
      setCancelling(false);
    }
  }

  const placedDate = new Date(order.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const placedTime = new Date(order.createdAt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const addr = order.shippingAddressSnapshot;
  const ship = order.shippingInfo;
  const hasTrackingData = Boolean(
    ship.courierName ||
      ship.trackingNumber ||
      ship.trackingUrl ||
      ship.estimatedDeliveryDate,
  );

  return (
    <div className="space-y-8">
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Order History</span>
      </Link>

      {/* Top Summary & Progress Timeline */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-blush/40 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-mono text-lg font-semibold text-aubergine sm:text-xl">
                {order.orderNumber}
              </h2>
              <OrderStatusBadge status={order.orderStatus} />
            </div>
            <p className="mt-1.5 text-xs text-charcoal/70">
              Placed on {placedDate} at {placedTime}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="font-serif text-3xl font-semibold text-aubergine">
              {formatINR(order.totalAmount)}
            </span>
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </div>

        <div className="mt-6">
          <OrderProgressTimeline
            currentStatus={order.orderStatus}
            cancellationReason={order.cancellation?.reason}
          />
        </div>
      </section>

      {feedback ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed ${
            feedback.tone === "error"
              ? "border-error/35 bg-error/8 text-error"
              : "border-sage/65 bg-sage/15 text-aubergine"
          }`}
        >
          {feedback.tone === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Shipping & Tracking Card */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            <Truck className="h-4 w-4" />
            <span>Shipment &amp; Tracking</span>
          </div>

          <a
            href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-blush/80 bg-white px-3.5 py-1 text-xs font-semibold text-aubergine transition-colors hover:border-plum"
          >
            <Printer className="h-3.5 w-3.5 text-plum" />
            <span>Download / Print Invoice</span>
          </a>
        </div>

        {hasTrackingData ? (
          <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-charcoal/60">Courier Partner</p>
              <p className="mt-0.5 font-medium text-charcoal">
                {ship.courierName ?? "Assigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-charcoal/60">Tracking Number</p>
              <p className="mt-0.5 font-mono text-sm font-medium text-aubergine">
                {ship.trackingNumber ?? "Pending"}
              </p>
            </div>
            <div>
              <p className="text-xs text-charcoal/60">Expected / Delivered</p>
              <p className="mt-0.5 font-medium text-charcoal">
                {ship.deliveredAt
                  ? `Delivered on ${new Date(ship.deliveredAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                  : ship.estimatedDeliveryDate
                    ? new Date(ship.estimatedDeliveryDate).toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "short", year: "numeric" },
                      )
                    : "Updating soon"}
              </p>
            </div>

            {ship.trackingUrl ? (
              <div className="sm:col-span-3">
                <a
                  href={ship.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-plum/40 bg-peach/50 px-4 py-2 text-xs font-semibold text-aubergine transition-colors hover:border-plum hover:bg-peach"
                >
                  <span>Open Courier Tracking Link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : null}

            {ship.shippingHistory.length > 0 ? (
              <div className="border-t border-blush/45 pt-4 sm:col-span-3">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
                  Courier Checkpoints
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-charcoal/80">
                  {ship.shippingHistory.slice(0, 8).map((ev, idx) => (
                    <li
                      key={`${ev.timestamp}-${idx}`}
                      className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-peach/25 px-3 py-2"
                    >
                      <span>
                        <strong className="text-aubergine">{ev.status}</strong> —{" "}
                        {ev.activity}
                        {ev.location ? ` (${ev.location})` : ""}
                      </span>
                      <span className="text-[11px] text-charcoal/60">
                        {new Date(ev.timestamp).toLocaleString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-charcoal/75">
            {order.orderStatus === "CANCELLED"
              ? "This order was cancelled prior to courier dispatch."
              : "Courier and tracking details will be posted here as soon as your parcel is dispatched from our studio."}
          </p>
        )}
      </section>

      {/* Main Two-Column Grid: Items + Address/Payment/History */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Ordered Items */}
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <h3 className="font-serif text-2xl font-semibold text-aubergine">
              Ordered Pieces ({order.itemCount})
            </h3>

            <ul className="mt-5 divide-y divide-blush/40">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${item.selectedSize}-${item.selectedColor}-${idx}`}
                  className="flex gap-4 py-4 first:pt-0"
                >
                  <Link
                    href={`/product/${item.productSlug}`}
                    className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl border border-silver/65 bg-peach/40"
                  >
                    <Image
                      src={item.productImage}
                      alt={item.productName}
                      fill
                      unoptimized={isDev}
                      sizes="80px"
                      className="object-cover object-top"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <Link
                        href={`/product/${item.productSlug}`}
                        className="font-serif text-xl font-medium text-aubergine hover:text-plum"
                      >
                        {item.productName}
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-charcoal/75">
                        <span className="rounded-full bg-peach/80 px-2.5 py-0.5 font-medium text-aubergine">
                          Size {item.selectedSize}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blush/60 bg-ivory px-2.5 py-0.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: item.selectedColorHex }}
                          />
                          <span>{item.selectedColor}</span>
                        </span>
                        <span>Qty: {item.quantity}</span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between text-xs">
                      <span className="text-charcoal/65">
                        {formatINR(item.unitPrice)} each
                      </span>
                      <span className="font-serif text-lg font-semibold text-aubergine">
                        {formatINR(item.itemSubtotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Status History Log */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <Clock className="h-4 w-4" />
              <span>Order Status Timeline</span>
            </div>

            <ol className="mt-5 space-y-4 border-l border-blush/70 pl-5">
              {[...order.statusHistory].reverse().map((entry, idx) => {
                const formattedTs = new Date(entry.timestamp).toLocaleString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                );
                return (
                  <li key={`${entry.status}-${entry.timestamp}-${idx}`} className="relative">
                    <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-plum ring-4 ring-ivory" />
                    <p className="text-sm font-semibold text-aubergine">
                      {ORDER_STATUS_LABELS[entry.status]}
                    </p>
                    <p className="text-xs text-charcoal/65">{formattedTs}</p>
                    {entry.note ? (
                      <p className="mt-1 text-xs text-charcoal/80">
                        {entry.note}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Right Column: Address, Totals & Cancellation */}
        <div className="space-y-6 lg:col-span-5">
          {/* Address Snapshot */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <MapPin className="h-4 w-4" />
              <span>Delivery Address Snapshot</span>
            </div>

            <address className="mt-3 space-y-1 text-sm leading-relaxed not-italic text-charcoal/80">
              <p className="font-serif text-lg font-semibold text-aubergine">
                {addr.fullName} ({addr.addressType})
              </p>
              <p>{addr.houseNumberOrBuilding}</p>
              <p>{addr.locality}</p>
              {addr.landmark ? <p>Landmark: {addr.landmark}</p> : null}
              <p className="font-medium text-charcoal">
                {addr.city}, {addr.state} – {addr.pincode}
              </p>
              <p className="pt-1 text-xs text-charcoal/70">
                Mobile: +91 {addr.phoneNumber}
              </p>
            </address>
          </section>

          {/* Payment & Totals */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <Banknote className="h-4 w-4" />
              <span>Payment Summary</span>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-charcoal/75">
                <dt>Payment Method</dt>
                <dd className="font-medium text-charcoal">Cash on Delivery</dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between text-charcoal/75">
                  <dt>Collection Savings</dt>
                  <dd className="font-medium text-plum">
                    −{formatINR(order.discount)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between text-charcoal/75">
                <dt>Subtotal</dt>
                <dd className="font-medium text-charcoal">
                  {formatINR(order.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-charcoal/75">
                <dt>Shipping</dt>
                <dd className="font-medium text-plum">
                  {order.shippingCharge === 0
                    ? "Complimentary"
                    : formatINR(order.shippingCharge)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-blush/45 pt-3">
                <dt className="text-xs font-semibold tracking-wider text-charcoal/80 uppercase">
                  Total Amount
                </dt>
                <dd className="font-serif text-2xl font-semibold text-aubergine">
                  {formatINR(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Order Cancellation Section */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <h3 className="font-serif text-xl font-semibold text-aubergine">
              Order Cancellation
            </h3>

            {order.orderStatus === "CANCELLED" ? (
              <p className="mt-2 text-xs leading-relaxed text-charcoal/75">
                Cancelled on{" "}
                {order.cancellation
                  ? new Date(order.cancellation.cancelledAt).toLocaleDateString(
                      "en-IN",
                      { day: "numeric", month: "long", year: "numeric" },
                    )
                  : placedDate}
                .
              </p>
            ) : order.canCancel ? (
              <div className="mt-3">
                {!confirmCancelOpen ? (
                  <>
                    <p className="text-xs leading-relaxed text-charcoal/75">
                      Need to change your mind? You can cancel this order online
                      before it is dispatched from our studio.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-4 border-error/45 text-error hover:border-error hover:bg-error/8"
                      onClick={() => setConfirmCancelOpen(true)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel This Order</span>
                    </Button>
                  </>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-error/35 bg-peach/35 p-4">
                    <p className="text-xs font-semibold text-aubergine">
                      Confirm Order Cancellation?
                    </p>
                    <p className="text-xs text-charcoal/75">
                      This action cannot be undone. Reserved items will be
                      released back to stock.
                    </p>

                    <div>
                      <label
                        htmlFor="cancel-reason"
                        className="mb-1 block text-[11px] font-medium text-charcoal/75"
                      >
                        Reason for cancellation (optional)
                      </label>
                      <textarea
                        id="cancel-reason"
                        rows={2}
                        maxLength={280}
                        disabled={cancelling}
                        placeholder="e.g. Ordered the wrong size or colour"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        className="w-full rounded-xl border border-blush/80 bg-ivory px-3 py-2 text-xs text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={cancelling}
                        onClick={() => void handleConfirmCancel()}
                        className="border-error bg-error text-ivory hover:opacity-90"
                      >
                        {cancelling ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Cancelling...</span>
                          </>
                        ) : (
                          <span>Yes, Cancel Order</span>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={cancelling}
                        onClick={() => setConfirmCancelOpen(false)}
                      >
                        Keep Order
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                <div className="flex items-start gap-2 text-xs leading-relaxed text-charcoal/75">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
                  <span>
                    Online cancellation is unavailable because this order is
                    already{" "}
                    <strong>{ORDER_STATUS_LABELS[order.orderStatus]}</strong>.
                    {order.orderStatus === "DELIVERED"
                      ? " Delivered pieces remain eligible for a 14-day return or size replacement."
                      : " Once delivered, eligible pieces qualify for our 14-day return & size exchange policy."}
                  </span>
                </div>

                {order.orderStatus === "DELIVERED" ? (
                  <div className="border-t border-blush/45 pt-4">
                    {!returnOpen ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setReturnOpen(true)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Request Return / Replacement</span>
                        </Button>
                        <Link
                          href="/account/returns"
                          className="text-xs font-medium text-plum underline underline-offset-4 hover:text-aubergine"
                        >
                          View All Returns ({existingReturns.length})
                        </Link>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => void handleSubmitReturn(e)}
                        className="space-y-3 rounded-2xl border border-blush/70 bg-peach/30 p-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-aubergine uppercase tracking-[0.1em]">
                            New Return or Replacement Request
                          </h3>
                          <button
                            type="button"
                            onClick={() => setReturnOpen(false)}
                            className="text-xs text-charcoal/60 hover:text-aubergine cursor-pointer"
                          >
                            Close
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-charcoal/75">
                              Request Type
                            </label>
                            <select
                              value={requestType}
                              onChange={(e) =>
                                setRequestType(e.target.value as ReturnRequestType)
                              }
                              className="w-full rounded-xl border border-blush/80 bg-ivory px-3 py-2 text-xs text-charcoal focus:border-plum focus:outline-none"
                            >
                              <option value="RETURN">
                                Return (Manual COD/UPI Refund)
                              </option>
                              <option value="REPLACEMENT">
                                Size / Piece Replacement
                              </option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-charcoal/75">
                              Reason Category
                            </label>
                            <select
                              value={reasonCategory}
                              onChange={(e) =>
                                setReasonCategory(
                                  e.target.value as ReturnReasonCategory,
                                )
                              }
                              className="w-full rounded-xl border border-blush/80 bg-ivory px-3 py-2 text-xs text-charcoal focus:border-plum focus:outline-none"
                            >
                              {RETURN_REASON_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {RETURN_REASON_LABELS[cat]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-[11px] font-medium text-charcoal/75">
                            Select Item Quantities
                          </p>
                          {order.items.map((item, idx) => {
                            const key = `${item.productId}::${item.selectedSize}::${item.selectedColor}::${idx}`;
                            const qty = selectedItemQty[key] ?? 0;
                            return (
                              <div
                                key={key}
                                className="flex items-center justify-between gap-2 rounded-xl border border-blush/55 bg-ivory px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-aubergine">
                                    {item.productName}
                                  </p>
                                  <p className="text-[11px] text-charcoal/65">
                                    {item.selectedSize} · {item.selectedColor} (Ordered{" "}
                                    {item.quantity})
                                  </p>
                                </div>
                                <select
                                  value={qty}
                                  onChange={(e) =>
                                    setSelectedItemQty((prev) => ({
                                      ...prev,
                                      [key]: Number(e.target.value),
                                    }))
                                  }
                                  className="rounded-lg border border-blush/80 bg-peach/30 px-2 py-1 text-xs text-charcoal"
                                >
                                  {Array.from(
                                    { length: item.quantity + 1 },
                                    (_, n) => n,
                                  ).map((n) => (
                                    <option key={n} value={n}>
                                      Qty: {n}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-charcoal/75">
                            Details (minimum 8 characters)
                          </label>
                          <textarea
                            required
                            minLength={8}
                            maxLength={600}
                            rows={2}
                            value={reasonDetails}
                            onChange={(e) => setReasonDetails(e.target.value)}
                            placeholder="Describe fit feedback, defect details, or preferred replacement size..."
                            className="w-full rounded-xl border border-blush/80 bg-ivory px-3 py-2 text-xs text-charcoal focus:border-plum focus:outline-none"
                          />
                        </div>

                        <Button
                          type="submit"
                          size="sm"
                          disabled={submittingReturn}
                        >
                          {submittingReturn
                            ? "Submitting..."
                            : "Submit Request"}
                        </Button>
                      </form>
                    )}

                    {existingReturns.length > 0 ? (
                      <div className="mt-4 space-y-2">
                        <p className="text-[11px] font-semibold tracking-[0.12em] text-plum uppercase">
                          Submitted Requests For This Order
                        </p>
                        {existingReturns.map((ret) => (
                          <div
                            key={ret.id}
                            className="rounded-xl border border-blush/60 bg-peach/25 px-3 py-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-aubergine">
                                {ret.returnNumber} · {ret.requestType}
                              </span>
                              <span className="rounded-full bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-plum">
                                {RETURN_STATUS_LABELS[ret.status]}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-charcoal/75">
                              {REFUND_STATUS_LABELS[ret.refundStatus]}
                              {ret.requestedAmount > 0
                                ? ` · Est. Refund ${formatINR(ret.requestedAmount)}`
                                : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
