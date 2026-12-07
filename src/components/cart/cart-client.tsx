"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useStore } from "@/context/store-context";
import { formatINR } from "@/lib/utils";
import { QuantitySelector } from "@/components/products/quantity-selector";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export function CartClient() {
  const { user } = useAuth();
  const {
    cart,
    cartSummary,
    cartNotices,
    dismissCartNotices,
    hydrated,
    syncing,
    busyItemKey,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  const isDev = process.env.NODE_ENV === "development";

  if (!hydrated || syncing) {
    return (
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-3xl border border-blush/45 bg-ivory/75"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-3xl border border-blush/45 bg-ivory/75 lg:col-span-4" />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="space-y-6">
        {cartNotices.length > 0 ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-2xl border border-caramel/40 bg-ivory p-4 text-xs leading-relaxed text-charcoal"
          >
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <ul className="space-y-1">
                {cartNotices.map((notice, idx) => (
                  <li key={`${notice.type}-${idx}`}>{notice.message}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={dismissCartNotices}
              aria-label="Dismiss notices"
              className="rounded-full p-1 text-charcoal/60 hover:bg-peach hover:text-aubergine cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Your shopping bag is empty"
          description="Explore breathable European-flax linen shirts, Supima cotton tees, and tailored silhouettes to curate your everyday wardrobe."
          actionLabel="Explore Collection"
          actionHref="/shop"
        />
      </div>
    );
  }

  const shippingProgress =
    cartSummary.freeShippingThreshold <= 0
      ? 100
      : Math.min(
          100,
          Math.round(
            (cartSummary.subtotal / cartSummary.freeShippingThreshold) * 100,
          ),
        );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left Column: Cart Items */}
      <div className="lg:col-span-8">
        {/* Price or Availability Notices */}
        <AnimatePresence>
          {cartNotices.length > 0 ? (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="status"
              className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-caramel/45 bg-ivory p-4 text-xs leading-relaxed text-charcoal shadow-2xs"
            >
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <div>
                  <p className="font-semibold text-aubergine">
                    Bag Availability &amp; Pricing Update
                  </p>
                  <ul className="mt-1 space-y-0.5 text-charcoal/80">
                    {cartNotices.map((notice, idx) => (
                      <li key={`${notice.type}-${idx}`}>{notice.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissCartNotices}
                aria-label="Dismiss update notice"
                className="rounded-full p-1 text-charcoal/60 hover:bg-peach hover:text-aubergine cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Complimentary Shipping Progress */}
        <div className="mb-6 rounded-2xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:px-5">
          <div className="flex items-center justify-between gap-3 text-xs">
            {cartSummary.amountToFreeShipping > 0 ? (
              <p className="flex items-center gap-2 text-charcoal">
                <Truck className="h-4 w-4 shrink-0 text-plum" />
                <span>
                  Add{" "}
                  <strong className="font-semibold text-aubergine">
                    {formatINR(cartSummary.amountToFreeShipping)}
                  </strong>{" "}
                  more to unlock complimentary pan-India delivery.
                </span>
              </p>
            ) : (
              <p className="flex items-center gap-2 font-medium text-aubergine">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-plum" />
                <span>
                  You have unlocked complimentary pan-India showroom delivery.
                </span>
              </p>
            )}
            <span className="shrink-0 font-medium text-plum">
              {shippingProgress}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-peach">
            <div
              className="h-full rounded-full bg-gradient-to-r from-plum to-aubergine transition-all duration-300"
              style={{ width: `${shippingProgress}%` }}
            />
          </div>
        </div>

        {/* Bag Header Row */}
        <div className="mb-4 flex items-center justify-between px-1">
          <p className="text-xs font-semibold tracking-[0.14em] text-charcoal/70 uppercase">
            {cartSummary.itemCount}{" "}
            {cartSummary.itemCount === 1 ? "Piece" : "Pieces"} Selected
          </p>
          <button
            type="button"
            disabled={busyItemKey === "__clear__"}
            onClick={() => void clearCart()}
            className="text-xs font-medium text-charcoal/65 underline underline-offset-4 transition-colors hover:text-error disabled:opacity-50 cursor-pointer"
          >
            {busyItemKey === "__clear__" ? "Clearing..." : "Clear Bag"}
          </button>
        </div>

        {/* Cart Line Items */}
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {cart.map((item) => {
              const isItemBusy = busyItemKey === item.key;
              const lineSubtotal =
                item.lineSubtotal ?? item.price * item.quantity;

              return (
                <motion.li
                  key={item.key}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-4 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:flex-row sm:gap-6 sm:p-6"
                >
                  <div className="flex gap-4 sm:contents">
                    <Link
                      href={`/product/${item.slug}`}
                      className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-2xl border border-silver/70 bg-peach/40 sm:w-32"
                    >
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        unoptimized={isDev}
                        sizes="(max-width: 640px) 96px, 128px"
                        className="object-cover object-top transition-transform duration-300 hover:scale-[1.03]"
                      />
                    </Link>

                    {/* Mobile Title + Attributes */}
                    <div className="min-w-0 flex-1 sm:hidden">
                      <Link
                        href={`/product/${item.slug}`}
                        className="line-clamp-2 font-serif text-lg leading-snug font-semibold text-aubergine hover:text-plum"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-charcoal/75">
                        <span className="rounded-full bg-peach/80 px-2.5 py-0.5 font-medium text-aubergine">
                          Size {item.size}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blush/60 bg-ivory px-2.5 py-0.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span className="truncate">{item.color}</span>
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-baseline gap-2">
                        <span className="text-xs text-charcoal/65">Unit:</span>
                        <span className="text-sm font-medium text-charcoal">
                          {formatINR(item.price)}
                        </span>
                        {item.originalPrice &&
                        item.originalPrice > item.price ? (
                          <span className="text-xs text-charcoal/45 line-through">
                            {formatINR(item.originalPrice)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Desktop Info + Shared Controls */}
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="hidden items-start justify-between gap-4 sm:flex">
                      <div className="min-w-0">
                        <Link
                          href={`/product/${item.slug}`}
                          className="font-serif text-2xl font-semibold text-aubergine transition-colors hover:text-plum"
                        >
                          {item.name}
                        </Link>

                        <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs text-charcoal/75">
                          <span className="rounded-full bg-peach/80 px-3 py-0.5 font-medium text-aubergine">
                            Size: {item.size}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-blush/60 bg-ivory px-3 py-0.5">
                            <span
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: item.colorHex }}
                            />
                            <span>{item.color}</span>
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline gap-2 text-xs text-charcoal/70">
                          <span>Unit Price:</span>
                          <span className="text-sm font-semibold text-charcoal">
                            {formatINR(item.price)}
                          </span>
                          {item.originalPrice &&
                          item.originalPrice > item.price ? (
                            <span className="text-xs text-charcoal/45 line-through">
                              {formatINR(item.originalPrice)}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] font-medium tracking-wider text-charcoal/55 uppercase">
                          Item Subtotal
                        </p>
                        <p className="mt-0.5 font-serif text-2xl font-semibold text-aubergine">
                          {formatINR(lineSubtotal)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-blush/35 pt-3.5 sm:mt-5 sm:pt-4">
                      <div className="flex items-center gap-3">
                        <QuantitySelector
                          size="sm"
                          value={item.quantity}
                          disabled={isItemBusy}
                          max={Math.min(20, item.maxStock)}
                          onChange={(next) =>
                            void updateCartQuantity(item.key, next)
                          }
                        />
                        {item.maxStock <= 5 ? (
                          <span className="text-[11px] font-medium text-caramel">
                            Only {item.maxStock} in stock
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="font-serif text-lg font-semibold text-aubergine sm:hidden">
                          {formatINR(lineSubtotal)}
                        </span>

                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => void removeFromCart(item.key)}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-charcoal/70 transition-colors hover:bg-peach hover:text-error disabled:opacity-50 cursor-pointer"
                        >
                          {isItemBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        <div className="mt-7">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-plum uppercase transition-colors hover:text-aubergine"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>

      {/* Right Column: Authoritative Order Summary */}
      <aside className="lg:col-span-4">
        <div className="sticky top-28 rounded-3xl border border-blush/65 bg-ivory p-6 text-charcoal shadow-sm sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-plum uppercase">
              {user ? "Saved Account Bag" : "Guest Shopping Bag"}
            </p>
            <span className="rounded-full bg-peach px-2.5 py-0.5 text-[10px] font-semibold text-aubergine">
              {cartSummary.itemCount}{" "}
              {cartSummary.itemCount === 1 ? "item" : "items"}
            </span>
          </div>

          <h2 className="mt-2 font-serif text-3xl font-semibold text-aubergine">
            Order Summary
          </h2>

          <dl className="mt-6 space-y-3.5 border-b border-blush/50 pb-5 text-sm">
            {cartSummary.discountTotal > 0 ? (
              <>
                <div className="flex items-center justify-between">
                  <dt className="text-charcoal/70">Total MRP</dt>
                  <dd className="text-charcoal/70">
                    {formatINR(cartSummary.mrpTotal)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-charcoal/70">Collection Savings</dt>
                  <dd className="font-medium text-plum">
                    −{formatINR(cartSummary.discountTotal)}
                  </dd>
                </div>
              </>
            ) : null}

            <div className="flex items-center justify-between">
              <dt className="text-charcoal/75">Subtotal</dt>
              <dd className="font-semibold text-charcoal">
                {formatINR(cartSummary.subtotal)}
              </dd>
            </div>

            <div className="flex items-center justify-between">
              <dt className="text-charcoal/75">Estimated Delivery</dt>
              <dd className="font-medium text-plum">
                {cartSummary.shippingFee === 0
                  ? "Complimentary"
                  : formatINR(cartSummary.shippingFee)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-xs font-semibold tracking-wider text-charcoal/75 uppercase">
              Total Amount
            </span>
            <span className="font-serif text-3xl font-semibold text-aubergine">
              {formatINR(cartSummary.total)}
            </span>
          </div>
          <p className="mt-1 text-xs text-charcoal/60">
            Prices include GST · Cash on Delivery supported across India.
          </p>

          <Link
            href="/checkout"
            className={buttonClasses({
              variant: "primary",
              size: "lg",
              fullWidth: true,
              className: "mt-6",
            })}
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/shop"
            className={buttonClasses({
              variant: "outline",
              size: "md",
              fullWidth: true,
              className: "mt-3",
            })}
          >
            Continue Shopping
          </Link>

          <div className="mt-6 flex items-start gap-2.5 border-t border-blush/40 pt-4 text-[11px] leading-relaxed text-charcoal/70">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
            <span>
              {user
                ? "Your bag is securely saved to your URBAN THREADS account across devices."
                : "Sign in at checkout to automatically merge and save this bag to your account."}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
