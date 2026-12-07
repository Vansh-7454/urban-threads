"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Loader2, ShoppingBag, Trash2 } from "lucide-react";
import type { Product } from "@/types/storefront";
import { useStore } from "@/context/store-context";
import { PriceDisplay } from "@/components/products/price-display";
import { RecentlyViewed } from "@/components/products/recently-viewed";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductGridSkeleton } from "@/components/ui/loading-skeleton";
import { cn } from "@/lib/utils";

function WishlistItemCard({ product }: { product: Product }) {
  const { moveWishlistToCart, removeFromWishlist } = useStore();
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product.sizes[0] ?? "One Size",
  );
  const [moving, setMoving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasHovered, setHasHovered] = useState(false);

  const isDev = process.env.NODE_ENV === "development";
  const activeColor = product.colors[selectedColorIdx] ??
    product.colors[0] ?? {
      name: "Default",
      hex: "#302A30",
    };

  const primaryImageUrl = activeColor.image ?? product.images[0]?.url ?? "";
  const primaryImageAlt = product.images[0]?.alt ?? product.name;
  const secondaryImage =
    product.images.length > 1 &&
    (!activeColor.image || activeColor.image === product.images[0]?.url)
      ? product.images[1]
      : undefined;

  const isOutOfStock = product.stock <= 0;

  async function handleMoveToBag() {
    if (moving || isOutOfStock) return;
    setError(null);
    setMoving(true);
    const result = await moveWishlistToCart(product, {
      size: selectedSize,
      color: activeColor.name,
      colorHex: activeColor.hex,
    });
    setMoving(false);
    if (!result.ok && result.error) {
      setError(result.error);
    }
  }

  async function handleRemove() {
    if (removing) return;
    setRemoving(true);
    await removeFromWishlist(product.id);
    setRemoving(false);
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.2 }}
      onMouseEnter={() => setHasHovered(true)}
      className="group flex flex-col overflow-hidden rounded-[24px] border-2 border-[#DCEEF9] bg-white p-2.5 shadow-[0_6px_18px_rgba(22,119,187,0.06)] transition-all hover:-translate-y-1 hover:border-[#2399DC]"
    >
      {/* Image Frame */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[18px] bg-[#E8F5FC] ring-1 ring-[#DCEEF9]">
        <Link
          href={`/product/${product.slug}`}
          className="relative block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          {primaryImageUrl ? (
            <Image
              src={primaryImageUrl}
              alt={primaryImageAlt}
              fill
              unoptimized={isDev}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className={cn(
                "object-cover object-top transition-transform duration-500 ease-out",
                !secondaryImage && "group-hover:scale-[1.03]",
              )}
            />
          ) : null}

          {secondaryImage ? (
            <Image
              src={secondaryImage.url}
              alt={secondaryImage.alt}
              fill
              loading={hasHovered ? "eager" : "lazy"}
              unoptimized={isDev}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="z-10 bg-ivory object-cover object-top opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
            />
          ) : null}
        </Link>

        {/* Top-Right Remove Action */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          disabled={removing}
          onClick={() => void handleRemove()}
          aria-label={`Remove ${product.name} from wishlist`}
          title="Remove from wishlist"
          className="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-blush/65 bg-ivory/95 text-charcoal/75 shadow-2xs transition-colors hover:border-error/50 hover:text-error disabled:opacity-50 cursor-pointer"
        >
          {removing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </motion.button>
      </div>

      {/* Product Details + Variant Pickers */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#1677BB] uppercase">
            {product.category.replace("-", " ")}
          </p>

          <Link
            href={`/product/${product.slug}`}
            className="mt-1 line-clamp-1 text-base font-extrabold text-[#242424] transition-colors hover:text-[#1677BB]"
          >
            {product.name}
          </Link>

          <PriceDisplay
            price={product.price}
            originalPrice={product.originalPrice}
            size="sm"
            className="mt-1.5"
          />

          {/* Available Colours */}
          {product.colors.length > 0 ? (
            <div className="mt-3.5">
              <p className="text-[11px] text-charcoal/70">
                Colour:{" "}
                <span className="font-medium text-charcoal">
                  {activeColor.name}
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {product.colors.map((color, idx) => {
                  const selected = idx === selectedColorIdx;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => {
                        setSelectedColorIdx(idx);
                        setError(null);
                      }}
                      title={color.name}
                      aria-label={`Select colour ${color.name}`}
                      aria-pressed={selected}
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full border p-[1.5px] transition-all cursor-pointer",
                        selected
                          ? "border-plum ring-1 ring-plum/40"
                          : "border-blush hover:border-plum/60",
                      )}
                    >
                      <span
                        className="h-full w-full rounded-full border border-black/15"
                        style={{ backgroundColor: color.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Available Sizes */}
          {product.sizes.length > 0 ? (
            <div className="mt-3">
              <p className="text-[11px] text-charcoal/70">Size:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setSelectedSize(size);
                        setError(null);
                      }}
                      className={cn(
                        "min-w-8 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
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
            <p role="alert" className="mt-2.5 text-xs font-medium text-error">
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 border-t border-blush/40 pt-4">
          <Button
            size="sm"
            fullWidth
            disabled={isOutOfStock || moving}
            onClick={() => void handleMoveToBag()}
          >
            {moving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Moving to Bag...</span>
              </>
            ) : isOutOfStock ? (
              <span>Out of Stock</span>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Move to Bag ({selectedSize})</span>
              </>
            )}
          </Button>

          <Link
            href={`/product/${product.slug}`}
            className="py-1 text-center text-xs font-medium text-plum transition-colors hover:text-aubergine"
          >
            View Product Details
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

export function WishlistClient() {
  const {
    wishlistProducts,
    wishlistLoading,
    hydrated,
    syncing,
    moveWishlistToCart,
  } = useStore();
  const [movingAll, setMovingAll] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

  if (!hydrated || wishlistLoading || syncing) {
    return <ProductGridSkeleton count={4} />;
  }

  if (wishlistProducts.length === 0) {
    return (
      <>
        <EmptyState
          icon={<Heart className="h-5 w-5" />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any piece while browsing the showroom to save your favourite colours and silhouettes here."
          actionLabel="Explore Collection"
          actionHref="/shop"
        />
        <RecentlyViewed />
      </>
    );
  }

  const inStockProducts = wishlistProducts.filter((p) => p.stock > 0);

  async function handleMoveAllToBag() {
    if (movingAll || inStockProducts.length === 0) return;
    setMovingAll(true);
    setBulkMessage(null);
    let movedCount = 0;
    for (const product of inStockProducts) {
      const color = product.colors[0] ?? { name: "Default", hex: "#302A30" };
      const size = product.sizes[0] ?? "One Size";
      const res = await moveWishlistToCart(product, {
        size,
        color: color.name,
        colorHex: color.hex,
      });
      if (res.ok) movedCount += 1;
    }
    setMovingAll(false);
    setBulkMessage(
      movedCount > 0
        ? `Moved ${movedCount} saved piece${movedCount === 1 ? "" : "s"} to your shopping bag.`
        : "Unable to move saved items right now.",
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blush/55 bg-ivory px-4 py-3 sm:px-5">
        <p className="text-xs font-medium text-charcoal/80">
          <span className="font-semibold text-aubergine">
            {wishlistProducts.length}
          </span>{" "}
          saved piece{wishlistProducts.length === 1 ? "" : "s"} ·{" "}
          {inStockProducts.length} ready to ship
        </p>

        {inStockProducts.length > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={movingAll}
            onClick={() => void handleMoveAllToBag()}
          >
            {movingAll ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Moving All...</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Move All In-Stock to Bag ({inStockProducts.length})</span>
              </>
            )}
          </Button>
        ) : null}
      </div>

      {bulkMessage ? (
        <p
          role="status"
          className="mb-5 rounded-2xl border border-sage/60 bg-sage/20 px-4 py-2.5 text-xs font-medium text-aubergine"
        >
          {bulkMessage}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <AnimatePresence initial={false}>
          {wishlistProducts.map((product) => (
            <WishlistItemCard key={product.id} product={product} />
          ))}
        </AnimatePresence>
      </div>

      <RecentlyViewed />
    </div>
  );
}
