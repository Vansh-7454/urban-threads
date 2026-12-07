"use client";

import { useState, type FormEvent } from "react";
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
  FileText,
  Loader2,
  MapPin,
  Printer,
  RefreshCw,
  Truck,
  User,
} from "lucide-react";
import {
  OrderProgressTimeline,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ShippingProviderSummary } from "@/lib/services/shipping";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
  type SerializedAdminOrder,
} from "@/types/order";

interface AdminOrderDetailClientProps {
  initialOrder: SerializedAdminOrder;
  providerSummary?: ShippingProviderSummary;
}

export function AdminOrderDetailClient({
  initialOrder,
  providerSummary,
}: AdminOrderDetailClientProps) {
  const router = useRouter();
  const [order, setOrder] = useState<SerializedAdminOrder>(initialOrder);

  // Status & Internal Note state
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">(
    initialOrder.allowedNextStatuses[0] ?? "",
  );
  const [statusNote, setStatusNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  // Shipping & Tracking state
  const [courierName, setCourierName] = useState(
    initialOrder.shippingInfo.courierName ?? "",
  );
  const [trackingNumber, setTrackingNumber] = useState(
    initialOrder.shippingInfo.trackingNumber ?? "",
  );
  const [trackingUrl, setTrackingUrl] = useState(
    initialOrder.shippingInfo.trackingUrl ?? "",
  );
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState(
    initialOrder.shippingInfo.estimatedDeliveryDate
      ? initialOrder.shippingInfo.estimatedDeliveryDate.slice(0, 10)
      : "",
  );
  const [savingShipping, setSavingShipping] = useState(false);
  const [providerBusy, setProviderBusy] = useState(false);

  // Payment Collection state
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(
    initialOrder.paymentStatus,
  );
  const [paymentNote, setPaymentNote] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const isDev = process.env.NODE_ENV === "development";

  function applyUpdatedOrder(updated: SerializedAdminOrder, msg: string) {
    setOrder(updated);
    setNextStatus(updated.allowedNextStatuses[0] ?? "");
    setPaymentStatus(updated.paymentStatus);
    setCourierName(updated.shippingInfo.courierName ?? "");
    setTrackingNumber(updated.shippingInfo.trackingNumber ?? "");
    setTrackingUrl(updated.shippingInfo.trackingUrl ?? "");
    setEstimatedDeliveryDate(
      updated.shippingInfo.estimatedDeliveryDate
        ? updated.shippingInfo.estimatedDeliveryDate.slice(0, 10)
        : "",
    );
    setBanner({ tone: "success", message: msg });
    router.refresh();
  }

  async function handleCreateProviderShipment() {
    if (providerBusy) return;
    setProviderBusy(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/shipping/provider`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lengthCm: 32,
            breadthCm: 26,
            heightCm: 6,
            weightKg: 0.5,
          }),
        },
      );
      const json = (await res.json()) as ApiResponse<{
        order: SerializedAdminOrder;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          message: !json.success
            ? json.error.message
            : "Unable to create Shiprocket shipment.",
        });
        return;
      }
      applyUpdatedOrder(
        json.data.order,
        "Shiprocket shipment created and order updated.",
      );
    } catch {
      setBanner({
        tone: "error",
        message: "Network error communicating with shipping provider.",
      });
    } finally {
      setProviderBusy(false);
    }
  }

  async function handleSyncProviderTracking() {
    if (providerBusy) return;
    setProviderBusy(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/shipping/sync`,
        {
          method: "POST",
          credentials: "same-origin",
        },
      );
      const json = (await res.json()) as ApiResponse<{
        order: SerializedAdminOrder;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          message: !json.success
            ? json.error.message
            : "Unable to sync courier tracking.",
        });
        return;
      }
      applyUpdatedOrder(
        json.data.order,
        "Courier tracking checkpoints synced.",
      );
    } catch {
      setBanner({
        tone: "error",
        message: "Network error syncing courier tracking.",
      });
    } finally {
      setProviderBusy(false);
    }
  }

  async function handleStatusSubmit(event: FormEvent) {
    event.preventDefault();
    if (!nextStatus && !internalNote.trim()) {
      setBanner({
        tone: "error",
        message: "Select a next order status or enter an internal note.",
      });
      return;
    }

    setSavingStatus(true);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/status`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(nextStatus ? { orderStatus: nextStatus } : {}),
            note: statusNote.trim() || null,
            internalNote: internalNote.trim() || null,
          }),
        },
      );

      const payload = (await res.json()) as ApiResponse<{
        order: SerializedAdminOrder;
      }>;

      if (!res.ok || !payload.success) {
        setBanner({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to update order status.",
        });
        return;
      }

      setStatusNote("");
      setInternalNote("");
      applyUpdatedOrder(payload.data.order, "Order status / note saved.");
    } catch {
      setBanner({
        tone: "error",
        message: "Network error while saving status.",
      });
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleShippingSubmit(event: FormEvent) {
    event.preventDefault();
    setSavingShipping(true);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/shipping`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courierName: courierName.trim() || null,
            trackingNumber: trackingNumber.trim() || null,
            trackingUrl: trackingUrl.trim() || null,
            estimatedDeliveryDate: estimatedDeliveryDate || null,
          }),
        },
      );

      const payload = (await res.json()) as ApiResponse<{
        order: SerializedAdminOrder;
      }>;

      if (!res.ok || !payload.success) {
        setBanner({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to update tracking details.",
        });
        return;
      }

      applyUpdatedOrder(
        payload.data.order,
        "Courier & tracking details updated.",
      );
    } catch {
      setBanner({
        tone: "error",
        message: "Network error while updating tracking details.",
      });
    } finally {
      setSavingShipping(false);
    }
  }

  async function handlePaymentSubmit(event: FormEvent) {
    event.preventDefault();
    setSavingPayment(true);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/payment`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentStatus,
            note: paymentNote.trim() || null,
          }),
        },
      );

      const payload = (await res.json()) as ApiResponse<{
        order: SerializedAdminOrder;
      }>;

      if (!res.ok || !payload.success) {
        setBanner({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to update payment status.",
        });
        return;
      }

      setPaymentNote("");
      applyUpdatedOrder(
        payload.data.order,
        "Cash on Delivery payment status updated.",
      );
    } catch {
      setBanner({
        tone: "error",
        message: "Network error while updating payment status.",
      });
    } finally {
      setSavingPayment(false);
    }
  }

  const placedDate = new Date(order.createdAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const addr = order.shippingAddressSnapshot;

  return (
    <div className="space-y-8">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to All Orders</span>
      </Link>

      {/* Order Header & Progress */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-blush/40 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-semibold text-aubergine">
                {order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.orderStatus} />
            </div>
            <p className="mt-1.5 text-xs text-charcoal/70">
              Placed on {placedDate} · Customer:{" "}
              <strong className="text-charcoal">
                {order.customerSnapshot.fullName}
              </strong>{" "}
              ({order.customerSnapshot.email})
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

      {banner ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed ${
            banner.tone === "error"
              ? "border-error/35 bg-error/8 text-error"
              : "border-sage/65 bg-sage/15 text-aubergine"
          }`}
        >
          {banner.tone === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          )}
          <span>{banner.message}</span>
        </div>
      ) : null}

      {/* Two-Column Operations Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Ordered Items + Timelines + Internal Notes */}
        <div className="space-y-8 lg:col-span-7">
          {/* Items */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <h2 className="font-serif text-2xl font-semibold text-aubergine">
              Ordered Pieces ({order.itemCount})
            </h2>

            <ul className="mt-5 divide-y divide-blush/40">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${item.selectedSize}-${idx}`}
                  className="flex gap-4 py-4 first:pt-0"
                >
                  <div className="relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-xl border border-silver/65 bg-peach/40">
                    <Image
                      src={item.productImage}
                      alt={item.productName}
                      fill
                      unoptimized={isDev}
                      sizes="64px"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-lg font-medium text-aubergine">
                      {item.productName}
                    </p>
                    <p className="mt-0.5 text-xs text-charcoal/70">
                      Size: {item.selectedSize} · Colour: {item.selectedColor} ·
                      Qty: {item.quantity}
                    </p>
                    <p className="mt-1 text-xs text-charcoal/65">
                      Unit Price: {formatINR(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-serif text-lg font-semibold text-aubergine">
                    {formatINR(item.itemSubtotal)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2 border-t border-blush/45 pt-4 text-xs">
              <div className="flex justify-between text-charcoal/75">
                <dt>Subtotal</dt>
                <dd>{formatINR(order.subtotal)}</dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between text-plum">
                  <dt>Discount</dt>
                  <dd>−{formatINR(order.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between text-charcoal/75">
                <dt>Shipping</dt>
                <dd>
                  {order.shippingCharge === 0
                    ? "Complimentary"
                    : formatINR(order.shippingCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-blush/40 pt-2.5 text-sm font-semibold text-aubergine">
                <dt>Total Payable (COD)</dt>
                <dd>{formatINR(order.totalAmount)}</dd>
              </div>
            </dl>
          </section>

          {/* Customer & Shipping Snapshot */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
                <User className="h-4 w-4" />
                <span>Customer Details</span>
              </div>
              <div className="mt-3 space-y-1 text-sm text-charcoal/80">
                <p className="font-semibold text-aubergine">
                  {order.customerSnapshot.fullName}
                </p>
                <p className="break-all text-xs">
                  {order.customerSnapshot.email}
                </p>
                <p className="text-xs">
                  Account Phone: +91 {order.customerSnapshot.phone}
                </p>
              </div>
            </section>

            <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
                <MapPin className="h-4 w-4" />
                <span>Shipping Snapshot ({addr.addressType})</span>
              </div>
              <address className="mt-3 space-y-0.5 text-xs leading-relaxed not-italic text-charcoal/80">
                <p className="font-semibold text-aubergine">{addr.fullName}</p>
                <p>{addr.houseNumberOrBuilding}</p>
                <p>{addr.locality}</p>
                {addr.landmark ? <p>Landmark: {addr.landmark}</p> : null}
                <p className="font-medium text-charcoal">
                  {addr.city}, {addr.state} – {addr.pincode}
                </p>
                <p>Delivery Phone: +91 {addr.phoneNumber}</p>
              </address>
            </section>
          </div>

          {/* Internal Admin Notes */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <FileText className="h-4 w-4" />
              <span>Internal Admin Notes ({order.internalNotes.length})</span>
            </div>

            {order.internalNotes.length === 0 ? (
              <p className="mt-3 text-xs text-charcoal/65">
                No internal notes recorded yet. Internal notes are visible only
                to Studio Admins.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {[...order.internalNotes].reverse().map((n) => (
                  <li
                    key={n.id}
                    className="rounded-2xl border border-blush/45 bg-peach/35 p-3.5 text-xs"
                  >
                    <p className="text-charcoal">{n.note}</p>
                    <p className="mt-1.5 text-[11px] text-charcoal/60">
                      {n.authorName} ·{" "}
                      {new Date(n.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Status Audit History */}
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <Clock className="h-4 w-4" />
              <span>Status History Audit Log</span>
            </div>

            <ol className="mt-5 space-y-4 border-l border-blush/70 pl-5">
              {[...order.statusHistory].reverse().map((entry, idx) => (
                <li
                  key={`${entry.status}-${entry.timestamp}-${idx}`}
                  className="relative"
                >
                  <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-plum ring-4 ring-ivory" />
                  <p className="text-sm font-semibold text-aubergine">
                    {ORDER_STATUS_LABELS[entry.status]}
                  </p>
                  <p className="text-[11px] text-charcoal/65">
                    {new Date(entry.timestamp).toLocaleString("en-IN")} · by{" "}
                    {entry.updatedByName} ({entry.updatedByRole})
                  </p>
                  {entry.note ? (
                    <p className="mt-1 text-xs text-charcoal/80">{entry.note}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right: Admin Control Panels */}
        <div className="space-y-6 lg:col-span-5">
          {/* Panel 1: Update Order Status & Internal Notes */}
          <form
            onSubmit={handleStatusSubmit}
            className="rounded-3xl border border-blush/65 bg-ivory p-6 shadow-2xs"
          >
            <h3 className="font-serif text-2xl font-semibold text-aubergine">
              Fulfillment Status &amp; Notes
            </h3>

            <div className="mt-4 space-y-4">
              {order.allowedNextStatuses.length > 0 ? (
                <div>
                  <label
                    htmlFor="admin-next-status"
                    className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
                  >
                    Transition Order Status
                  </label>
                  <select
                    id="admin-next-status"
                    value={nextStatus}
                    disabled={savingStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as OrderStatus | "")
                    }
                    className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
                  >
                    <option value="">— Keep current ({order.orderStatus}) —</option>
                    {order.allowedNextStatuses.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="rounded-xl bg-peach/45 p-3 text-xs text-charcoal/75">
                  This order is in a terminal state (
                  <strong>{ORDER_STATUS_LABELS[order.orderStatus]}</strong>).
                  You can still record internal notes below.
                </p>
              )}

              {nextStatus ? (
                <Input
                  label="Customer-Visible Status Note (Optional)"
                  name="statusNote"
                  placeholder="e.g. Dispatched from Mumbai hub"
                  disabled={savingStatus}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                />
              ) : null}

              <div>
                <label
                  htmlFor="admin-internal-note"
                  className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
                >
                  Internal Admin Note (Private)
                </label>
                <textarea
                  id="admin-internal-note"
                  rows={3}
                  maxLength={500}
                  disabled={savingStatus}
                  placeholder="Add private fulfillment or customer support note..."
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                size="md"
                fullWidth
                disabled={savingStatus}
              >
                {savingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  "Save Status / Note"
                )}
              </Button>
            </div>
          </form>

          {/* Panel 2: Shipping & Tracking */}
          <form
            onSubmit={handleShippingSubmit}
            className="rounded-3xl border border-blush/65 bg-ivory p-6 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-plum" />
                <h3 className="font-serif text-2xl font-semibold text-aubergine">
                  Courier &amp; Tracking
                </h3>
              </div>

              <a
                href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-blush/80 bg-white px-3 py-1 text-[11px] font-semibold text-aubergine hover:border-plum"
              >
                <Printer className="h-3 w-3 text-plum" />
                <span>Print Invoice</span>
              </a>
            </div>

            {/* Automated Shiprocket Bar */}
            <div className="mt-4 rounded-2xl border border-blush/65 bg-peach/30 p-3.5 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-aubergine">
                  Provider:{" "}
                  {providerSummary?.providerConfigured
                    ? `Shiprocket (${providerSummary.pickupLocation ?? "Primary"})`
                    : "Manual Courier Mode"}
                </span>
                {order.shippingInfo.shipmentId ? (
                  <span className="font-mono text-[11px] text-plum">
                    Shipment #{order.shippingInfo.shipmentId}
                  </span>
                ) : null}
              </div>

              {!providerSummary?.providerConfigured ? (
                <p className="text-[11px] text-charcoal/70">
                  Add <code>SHIPROCKET_EMAIL</code> and{" "}
                  <code>SHIPROCKET_PASSWORD</code> in <code>.env.local</code>{" "}
                  for automated AWB &amp; label creation, or enter courier details manually below.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {!order.shippingInfo.shipmentId &&
                  order.orderStatus !== "CANCELLED" &&
                  order.orderStatus !== "DELIVERED" ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={providerBusy}
                      onClick={() => void handleCreateProviderShipment()}
                    >
                      {providerBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Truck className="h-3.5 w-3.5" />
                      )}
                      <span>Create Shiprocket Shipment</span>
                    </Button>
                  ) : null}

                  {(order.shippingInfo.shipmentId ||
                    order.shippingInfo.awbCode) ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={providerBusy}
                      onClick={() => void handleSyncProviderTracking()}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Sync Live Tracking</span>
                    </Button>
                  ) : null}
                </div>
              )}

              {order.shippingInfo.labelUrl ? (
                <a
                  href={order.shippingInfo.labelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-plum underline"
                >
                  <span>Download Shipping Label PDF</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}

              {order.shippingInfo.shippingHistory.length > 0 ? (
                <div className="border-t border-blush/50 pt-2">
                  <p className="text-[10px] font-semibold tracking-wider text-plum uppercase">
                    Courier Tracking History
                  </p>
                  <ul className="mt-1.5 max-h-36 space-y-1 overflow-y-auto text-[11px] text-charcoal/80">
                    {order.shippingInfo.shippingHistory.map((ev, i) => (
                      <li key={`${ev.timestamp}-${i}`}>
                        <strong>{ev.status}</strong>: {ev.activity}
                        {ev.location ? ` (${ev.location})` : ""} ·{" "}
                        {new Date(ev.timestamp).toLocaleString("en-IN")}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="mt-4 space-y-4">
              <Input
                label="Courier Partner"
                name="courierName"
                placeholder="e.g. Blue Dart / Delhivery"
                disabled={savingShipping}
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
              />

              <Input
                label="Tracking / AWB Number"
                name="trackingNumber"
                placeholder="e.g. BD849201482IN"
                disabled={savingShipping}
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />

              <Input
                label="Tracking URL (Optional)"
                name="trackingUrl"
                type="url"
                placeholder="https://..."
                disabled={savingShipping}
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
              />

              <Input
                label="Estimated Delivery Date"
                name="estimatedDeliveryDate"
                type="date"
                disabled={savingShipping}
                value={estimatedDeliveryDate}
                onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
              />

              <Button
                type="submit"
                variant="secondary"
                size="md"
                fullWidth
                disabled={savingShipping}
              >
                {savingShipping ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating Tracking...</span>
                  </>
                ) : (
                  "Save Tracking Information"
                )}
              </Button>
            </div>
          </form>

          {/* Panel 3: COD Payment Collection */}
          <form
            onSubmit={handlePaymentSubmit}
            className="rounded-3xl border border-blush/65 bg-ivory p-6 shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 text-plum" />
              <h3 className="font-serif text-2xl font-semibold text-aubergine">
                COD Payment Status
              </h3>
            </div>
            <p className="mt-1 text-xs text-charcoal/70">
              Mark COD as Paid only after courier settlement is confirmed.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-payment-status"
                  className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
                >
                  Payment Status
                </label>
                <select
                  id="admin-payment-status"
                  value={paymentStatus}
                  disabled={savingPayment}
                  onChange={(e) =>
                    setPaymentStatus(e.target.value as PaymentStatus)
                  }
                  className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
                >
                  {PAYMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {PAYMENT_STATUS_LABELS[ps]}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Settlement Note (Optional)"
                name="paymentNote"
                placeholder="e.g. Remittance batch #COD-119"
                disabled={savingPayment}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
              />

              {order.paymentCollectedAt ? (
                <p className="text-xs text-plum">
                  Collected on{" "}
                  {new Date(order.paymentCollectedAt).toLocaleString("en-IN")}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="secondary"
                size="md"
                fullWidth
                disabled={savingPayment}
              >
                {savingPayment ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating Payment...</span>
                  </>
                ) : (
                  "Update Payment Status"
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
