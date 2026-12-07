"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Loader2, ShoppingBag, X } from "lucide-react";
import type { Product, ProductColor } from "@/types/storefront";
import { useStore } from "@/context/store-context";
import { PriceDisplay } from "@/components/products/price-display";
import { RatingDisplay } from "@/components/products/rating-display";
import { QuantitySelector } from "@/components/products/quantity-selector";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickBuyModalProps {
  product: Product | null;
  initialColorIndex?: number;
  onClose: () => void;
}

export function QuickBuyModal({
  product,
  initialColorIndex = 0,
  onClose,
}: QuickBuyModalProps) {
  const { addToCart } = useStore();
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedColor(
      product.colors[initialColorIndex] ?? product.colors[0] ?? null,
    );
    setSelectedSize(
      product.sizes.length === 1 ? (product.sizes[0] ?? "") : "",
    );
    setQuantity(1);
    setError("");
    setSubmitting(false);
    setAdded(false);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [product, initialColorIndex, onClose]);

  const variantStock = (() => {
    if (!product) return 0;
    if (product.variants && product.variants.length > 0 && selectedSize && selectedColor) {
      const v = product.variants.find(
        (item) =>
          item.size.toLowerCase() === selectedSize.toLowerCase() &&
          item.color.toLowerCase() === selectedColor.name.toLowerCase(),
      );
      return v ? v.stock : 0;
    }
    return product.stock;
  })();

  const isOutOfStock = variantStock <= 0;

  async function handleAdd() {
    if (!product || submitting) return;

    if (product.colors.length > 0 && !selectedColor?.name) {
      setError("Please select a colour to continue.");
      return;
    }

    if (product.sizes.length > 0 && !selectedSize) {
      setError("Please select a size before adding to your bag.");
      return;
    }

    if (isOutOfStock) {
      setError("This item is currently out of stock.");
      return;
    }

    const color = selectedColor ?? product.colors[0] ?? {
      name: "Default",
      hex: "#302A30",
    };

    setError("");
    setSubmitting(true);

    const result = await addToCart(product, {
      size: selectedSize || "One Size",
      color: color.name,
      colorHex: color.hex,
      quantity,
      openDrawer: true,
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Unable to add this item right now.");
      return;
    }

    setAdded(true);
    window.setTimeout(() => {
      onClose();
    }, 260);
  }

  const displayImage =
    selectedColor?.image ?? product?.images[0]?.url ?? "";

  return (
    <AnimatePresence>
      {product ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Quick add ${product.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-aubergine/40 backdrop-blur-xs"
            aria-hidden
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 grid max-h-[92vh] w-full max-w-2xl grid-cols-1 overflow-y-auto rounded-t-3xl border border-blush/65 bg-ivory shadow-2xl sm:grid-cols-12 sm:overflow-hidden sm:rounded-3xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick add"
              className="absolute top-3.5 right-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-blush/50 bg-ivory/95 text-charcoal transition-colors hover:bg-peach cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Left Image */}
            <div className="relative hidden aspect-[3/4] bg-peach/45 sm:col-span-5 sm:block">
              {displayImage ? (
                <Image
                  src={displayImage}
                  alt={product.name}
                  fill
                  unoptimized={process.env.NODE_ENV === "development"}
                  sizes="300px"
                  className="object-cover object-top"
                />
              ) : null}
            </div>

            {/* Right Controls */}
            <div className="flex flex-col justify-between p-5 sm:col-span-7 sm:p-7">
              <div>
                <div className="flex items-center gap-2 pr-8">
                  <span className="text-[11px] font-semibold tracking-[0.14em] text-plum uppercase">
                    {product.category.replace("-", " ")}
                  </span>
                  <span className="text-blush">·</span>
                  <RatingDisplay
                    rating={product.rating}
                    reviewCount={product.reviewCount}
                    compact
                  />
                </div>

                <h3 className="mt-1.5 font-serif text-2xl font-semibold text-aubergine">
                  {product.name}
                </h3>

                <PriceDisplay
                  price={product.price}
                  originalPrice={product.originalPrice}
                  size="md"
                  className="mt-2"
                />

                {/* Colour Selector */}
                {product.colors.length > 0 ? (
                  <div className="mt-5">
                    <p className="text-xs font-medium text-charcoal">
                      Colour:{" "}
                      <span className="font-normal text-charcoal/70">
                        {selectedColor?.name}
                      </span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.colors.map((color) => {
                        const active = selectedColor?.name === color.name;
                        return (
                          <button
                            key={color.name}
                            type="button"
                            onClick={() => {
                              setSelectedColor(color);
                              setError("");
                            }}
                            aria-label={color.name}
                            aria-pressed={active}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-full border p-0.5 transition-all cursor-pointer",
                              active
                                ? "border-plum ring-1 ring-plum"
                                : "border-blush/80 hover:border-plum/60",
                            )}
                          >
                            <span
                              className="h-full w-full rounded-full border border-black/10"
                              style={{ backgroundColor: color.hex }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Size Selector */}
                {product.sizes.length > 0 ? (
                  <div className="mt-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-charcoal">
                        Select Size
                      </p>
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          isOutOfStock ? "text-error" : "text-plum",
                        )}
                      >
                        {isOutOfStock
                          ? "Out of stock"
                          : variantStock > 5
                            ? "In stock"
                            : `Only ${variantStock} left`}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.sizes.map((size) => {
                        const active = selectedSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              setSelectedSize(size);
                              setError("");
                            }}
                            className={cn(
                              "min-w-11 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                              active
                                ? "border-plum bg-plum text-ivory"
                                : "border-blush/80 bg-ivory text-charcoal hover:border-plum",
                            )}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {error ? (
                  <p role="alert" className="mt-3 text-xs font-medium text-error">
                    {error}
                  </p>
                ) : null}

                {/* Quantity */}
                <div className="mt-5 flex items-center justify-between">
                  <span className="text-xs font-medium text-charcoal">
                    Quantity
                  </span>
                  <QuantitySelector
                    size="sm"
                    value={quantity}
                    disabled={isOutOfStock || submitting}
                    max={Math.max(1, Math.min(20, variantStock))}
                    onChange={(next) => {
                      setQuantity(next);
                      setError("");
                    }}
                  />
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-blush/45 pt-4">
                <Button
                  fullWidth
                  size="lg"
                  disabled={isOutOfStock || submitting}
                  onClick={() => void handleAdd()}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Adding to Bag...</span>
                    </>
                  ) : added ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : isOutOfStock ? (
                    <span>Currently Out of Stock</span>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>Add to Bag</span>
                    </>
                  )}
                </Button>
                <Link
                  href={`/product/${product.slug}`}
                  onClick={onClose}
                  className="flex items-center justify-center gap-1 py-1 text-xs font-medium text-plum transition-colors hover:text-aubergine"
                >
                  View Full Product Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
