"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/context/store-context";
import { formatINR } from "@/lib/utils";
import { QuantitySelector } from "@/components/products/quantity-selector";
import { Button, buttonClasses } from "@/components/ui/button";

export function CartDrawer() {
  const {
    cart,
    cartSummary,
    cartDrawerOpen,
    setCartDrawerOpen,
    recentlyAddedItem,
    busyItemKey,
    updateCartQuantity,
    removeFromCart,
  } = useStore();

  const isDev = process.env.NODE_ENV === "development";

  useEffect(() => {
    if (!cartDrawerOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCartDrawerOpen(false);
    }
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [cartDrawerOpen, setCartDrawerOpen]);

  const progress =
    cartSummary.freeShippingThreshold <= 0
      ? 100
      : Math.min(
          100,
          Math.round(
            (cartSummary.subtotal / cartSummary.freeShippingThreshold) * 100,
          ),
        );

  return (
    <AnimatePresence>
      {cartDrawerOpen ? (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping bag drawer"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-aubergine/35 backdrop-blur-xs"
            onClick={() => setCartDrawerOpen(false)}
            aria-hidden
          />

          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 flex w-full max-w-md flex-col bg-ivory shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#DCEEF9] bg-white px-5 py-4 text-[#242424] sm:px-6">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-[#1677BB]" />
                <span className="font-serif text-xl font-bold">
                  Your Bag ({cartSummary.itemCount})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close bag drawer"
                className="rounded-full p-1.5 text-[#525252] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Recently Added Confirmation Banner */}
            <AnimatePresence>
              {recentlyAddedItem ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden border-b border-blush/45 bg-sage/20"
                >
                  <div className="flex items-center gap-3 px-5 py-3 text-xs sm:px-6">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-plum" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-aubergine">
                        Added: {recentlyAddedItem.name}
                      </p>
                      <p className="text-[11px] text-charcoal/75">
                        Size {recentlyAddedItem.size} ·{" "}
                        {recentlyAddedItem.color} · Qty{" "}
                        {recentlyAddedItem.quantity}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* Free Shipping Progress */}
            {cart.length > 0 ? (
              <div className="border-b border-blush/45 bg-peach/45 px-5 py-3.5 sm:px-6">
                <p className="text-xs font-medium text-charcoal">
                  {cartSummary.amountToFreeShipping > 0 ? (
                    <>
                      Add{" "}
                      <span className="font-semibold text-aubergine">
                        {formatINR(cartSummary.amountToFreeShipping)}
                      </span>{" "}
                      more for complimentary pan-India shipping.
                    </>
                  ) : (
                    <span className="font-semibold text-aubergine">
                      Complimentary pan-India shipping unlocked!
                    </span>
                  )}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ivory">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-plum to-aubergine transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : null}

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-mauve/25 text-plum">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="mt-4 font-serif text-2xl font-medium text-aubergine">
                    Your bag is empty
                  </p>
                  <p className="mt-2 max-w-xs text-xs leading-relaxed text-charcoal/70">
                    Discover contemporary Indian silhouettes in linen, Supima
                    cotton, and selvedge denim.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setCartDrawerOpen(false)}
                    className={buttonClasses({ className: "mt-6" })}
                  >
                    Explore Collection
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-blush/40">
                  <AnimatePresence initial={false}>
                    {cart.map((item) => {
                      const isBusy = busyItemKey === item.key;
                      const isRecent = recentlyAddedItem?.key === item.key;
                      const lineTotal =
                        item.lineSubtotal ?? item.price * item.quantity;

                      return (
                        <motion.li
                          key={item.key}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 24 }}
                          transition={{ duration: 0.18 }}
                          className={`flex gap-3.5 py-4 first:pt-0 ${
                            isRecent ? "rounded-2xl bg-peach/30 px-2" : ""
                          }`}
                        >
                          <Link
                            href={`/product/${item.slug}`}
                            onClick={() => setCartDrawerOpen(false)}
                            className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl border border-silver/65 bg-peach/40"
                          >
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              unoptimized={isDev}
                              sizes="80px"
                              className="object-cover object-top"
                            />
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/product/${item.slug}`}
                                  onClick={() => setCartDrawerOpen(false)}
                                  className="line-clamp-1 font-serif text-lg font-medium text-aubergine hover:text-plum"
                                >
                                  {item.name}
                                </Link>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void removeFromCart(item.key)}
                                  aria-label={`Remove ${item.name}`}
                                  className="rounded-full p-1 text-charcoal/55 transition-colors hover:bg-peach hover:text-error disabled:opacity-40 cursor-pointer"
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-charcoal/70">
                                <span>Size {item.size}</span>
                                <span>·</span>
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                                <span className="truncate">{item.color}</span>
                              </p>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <QuantitySelector
                                size="sm"
                                value={item.quantity}
                                disabled={isBusy}
                                max={Math.min(20, item.maxStock)}
                                onChange={(next) =>
                                  void updateCartQuantity(item.key, next)
                                }
                              />
                              <span className="text-sm font-semibold text-aubergine">
                                {formatINR(lineTotal)}
                              </span>
                            </div>
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {/* Drawer Footer */}
            {cart.length > 0 ? (
              <div className="border-t border-blush/55 bg-peach/35 px-5 py-5 sm:px-6">
                {cartSummary.discountTotal > 0 ? (
                  <div className="mb-1.5 flex items-center justify-between text-xs text-plum">
                    <span>Collection Savings</span>
                    <span className="font-medium">
                      −{formatINR(cartSummary.discountTotal)}
                    </span>
                  </div>
                ) : null}

                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold tracking-[0.14em] text-charcoal/75 uppercase">
                    Subtotal
                  </span>
                  <span className="font-serif text-2xl font-semibold text-aubergine">
                    {formatINR(cartSummary.subtotal)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-charcoal/65">
                  Taxes included · Cash on Delivery available across India
                </p>

                <div className="mt-4 flex flex-col gap-2">
                  <Link
                    href="/checkout"
                    onClick={() => setCartDrawerOpen(false)}
                    className={buttonClasses({ fullWidth: true, size: "lg" })}
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/cart"
                      onClick={() => setCartDrawerOpen(false)}
                      className={buttonClasses({
                        variant: "secondary",
                        size: "sm",
                        fullWidth: true,
                      })}
                    >
                      View Bag
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      fullWidth
                      onClick={() => setCartDrawerOpen(false)}
                    >
                      Continue Shopping
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
