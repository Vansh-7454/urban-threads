import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  Calendar,
  CheckCircle2,
  MapPin,
  Package,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth";
import { ServiceError } from "@/lib/services/errors";
import { getCustomerOrderByNumber } from "@/lib/services/orders";
import { formatINR } from "@/lib/utils";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/types/order";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Confirmed",
  description: "Your URBAN THREADS Cash on Delivery order confirmation.",
};

interface OrderSuccessPageProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export default async function OrderSuccessPage({
  params,
}: OrderSuccessPageProps) {
  const { orderNumber } = await params;
  const user = await requireAuth(`/order-success/${orderNumber}`);

  let order;
  try {
    order = await getCustomerOrderByNumber(user.id, orderNumber);
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }

  const isDev = process.env.NODE_ENV === "development";
  const placedDate = new Date(order.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const placedTime = new Date(order.createdAt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const estimatedDelivery = order.shippingInfo.estimatedDeliveryDate
    ? new Date(order.shippingInfo.estimatedDeliveryDate).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "long",
          year: "numeric",
        },
      )
    : null;

  const addr = order.shippingAddressSnapshot;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      {/* Confirmation Banner */}
      <section className="rounded-3xl border border-blush/65 bg-ivory p-7 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage/30 text-plum">
          <CheckCircle2 className="h-7 w-7" />
        </div>

        <span className="mt-4 inline-block rounded-full bg-peach px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase">
          Order Confirmed
        </span>

        <h1 className="mt-3 font-serif text-3xl font-semibold text-aubergine sm:text-5xl">
          Thank You, <span className="italic text-plum">{user.firstName}</span>
        </h1>

        <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-charcoal/80">
          Your URBAN THREADS order has been recorded and reserved in our
          fulfillment studio. You can track its progress anytime from your
          account.
        </p>

        <div className="mt-7 grid grid-cols-1 gap-4 rounded-2xl border border-blush/55 bg-peach/40 p-4 text-left sm:grid-cols-3 sm:p-5">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] text-charcoal/60 uppercase">
              Order Number
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-aubergine">
              {order.orderNumber}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] text-charcoal/60 uppercase">
              Order Date
            </p>
            <p className="mt-1 text-sm font-medium text-charcoal">
              {placedDate} · {placedTime}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] text-charcoal/60 uppercase">
              Current Status
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-plum">
              <Package className="h-3.5 w-3.5" />
              {ORDER_STATUS_LABELS[order.orderStatus]}
            </p>
          </div>
        </div>

        {estimatedDelivery ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-sage/60 bg-sage/15 px-4 py-1.5 text-xs font-medium text-aubergine">
            <Calendar className="h-3.5 w-3.5 text-plum" />
            <span>Expected Delivery: {estimatedDelivery}</span>
          </div>
        ) : null}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
            className={buttonClasses({ variant: "primary", size: "lg" })}
          >
            <span>View Order Details</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/shop"
            className={buttonClasses({ variant: "outline", size: "lg" })}
          >
            Continue Shopping
          </Link>
        </div>
      </section>

      {/* Ordered Items + Address & Payment Summary */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Items */}
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8 lg:col-span-7">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Ordered Pieces ({order.itemCount})
          </h2>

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

        {/* Address & Totals */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <MapPin className="h-4 w-4" />
              <span>Delivery Address</span>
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

          <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <Banknote className="h-4 w-4" />
              <span>Payment &amp; Summary</span>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-charcoal/75">
                <dt>Payment Method</dt>
                <dd className="font-medium text-charcoal">Cash on Delivery</dd>
              </div>
              <div className="flex justify-between text-charcoal/75">
                <dt>Payment Status</dt>
                <dd className="font-medium text-plum">
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                </dd>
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
                  Total Payable on Delivery
                </dt>
                <dd className="font-serif text-2xl font-semibold text-aubergine">
                  {formatINR(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
