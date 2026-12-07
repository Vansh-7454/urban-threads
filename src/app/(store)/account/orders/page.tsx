import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-status-badge";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuth } from "@/lib/auth";
import { listCustomerOrdersSafe } from "@/lib/services/orders";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Orders",
  description: "Track your URBAN THREADS Cash on Delivery orders.",
};

export default async function AccountOrdersPage() {
  const user = await requireAuth("/account/orders");
  const orders = await listCustomerOrdersSafe(user.id, 30);
  const isDev = process.env.NODE_ENV === "development";

  return (
    <AccountShell
      user={user}
      title="Order History"
      subtitle="Track current shipments, view order receipts, and review past URBAN THREADS orders."
    >
      {orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No orders placed yet"
          description="Once you place your first Cash on Delivery order, your live shipment updates and order details will appear here."
          actionLabel="Explore Collection"
          actionHref="/shop"
        />
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const placedDate = new Date(order.createdAt).toLocaleDateString(
              "en-IN",
              {
                day: "numeric",
                month: "long",
                year: "numeric",
              },
            );

            return (
              <article
                key={order.id}
                className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs sm:p-7"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-blush/40 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-semibold text-aubergine">
                        {order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.orderStatus} />
                    </div>
                    <p className="mt-1.5 text-xs text-charcoal/70">
                      Placed on {placedDate} · {order.itemCount}{" "}
                      {order.itemCount === 1 ? "piece" : "pieces"} · Cash on
                      Delivery
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-1.5 sm:items-end">
                    <span className="font-serif text-2xl font-semibold text-aubergine">
                      {formatINR(order.totalAmount)}
                    </span>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </div>
                </div>

                {/* Items Preview */}
                <ul className="mt-4 divide-y divide-blush/30">
                  {order.items.slice(0, 3).map((item, idx) => (
                    <li
                      key={`${order.id}-${item.productId}-${item.selectedSize}-${idx}`}
                      className="flex items-center gap-3.5 py-3 first:pt-0"
                    >
                      <Link
                        href={`/product/${item.productSlug}`}
                        className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-xl border border-silver/65 bg-peach/40"
                      >
                        <Image
                          src={item.productImage}
                          alt={item.productName}
                          fill
                          unoptimized={isDev}
                          sizes="56px"
                          className="object-cover object-top"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/product/${item.productSlug}`}
                          className="line-clamp-1 font-serif text-lg font-medium text-aubergine hover:text-plum"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-xs text-charcoal/70">
                          Size: {item.selectedSize} · Colour:{" "}
                          {item.selectedColor} · Qty: {item.quantity}
                        </p>
                      </div>

                      <span className="text-xs font-semibold text-charcoal">
                        {formatINR(item.itemSubtotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.items.length > 3 ? (
                  <p className="mt-2 text-xs text-charcoal/65">
                    + {order.items.length - 3} more{" "}
                    {order.items.length - 3 === 1 ? "piece" : "pieces"} in this
                    order
                  </p>
                ) : null}

                {/* Footer Actions */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-blush/40 pt-4">
                  <p className="text-xs text-charcoal/70">
                    Delivering to {order.shippingAddressSnapshot.city},{" "}
                    {order.shippingAddressSnapshot.state} –{" "}
                    {order.shippingAddressSnapshot.pincode}
                  </p>

                  <Link
                    href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <span>View &amp; Track Order</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AccountShell>
  );
}
