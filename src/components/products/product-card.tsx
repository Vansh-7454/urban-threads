"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, Plus } from "lucide-react";
import type { Product } from "@/types/storefront";
import { useStore } from "@/context/store-context";
import { PriceDisplay } from "@/components/products/price-display";
import { RatingDisplay } from "@/components/products/rating-display";
import { QuickBuyModal } from "@/components/products/quick-buy-modal";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

const CARD_THEMES = [
  {
    border: "border-[#BDE3FA] hover:border-[#2399DC]",
    topBar: "bg-[#2399DC]",
    stage: "bg-[#E8F5FC]",
    ring: "ring-[#BDE3FA]",
    tint: "from-[#2399DC]/15",
    cta: "bg-[#E8F5FC] text-[#1677BB] hover:bg-[#2399DC] hover:text-white",
  },
  {
    border: "border-[#FFE373] hover:border-[#EAB308]",
    topBar: "bg-[#FFD52E]",
    stage: "bg-[#FFF5C7]/75",
    ring: "ring-[#FFE373]",
    tint: "from-[#FFD52E]/18",
    cta: "bg-[#FFF5C7] text-[#242424] hover:bg-[#FFD52E]",
  },
  {
    border: "border-[#FAC1C4] hover:border-[#EF3D45]",
    topBar: "bg-[#EF3D45]",
    stage: "bg-[#FCE7E8]/75",
    ring: "ring-[#FAC1C4]",
    tint: "from-[#EF3D45]/14",
    cta: "bg-[#FCE7E8] text-[#EF3D45] hover:bg-[#EF3D45] hover:text-white",
  },
  {
    border: "border-[#A7F3D0] hover:border-[#10B981]",
    topBar: "bg-[#10B981]",
    stage: "bg-[#ECFDF5]/85",
    ring: "ring-[#A7F3D0]",
    tint: "from-[#10B981]/14",
    cta: "bg-[#ECFDF5] text-[#047857] hover:bg-[#10B981] hover:text-white",
  },
] as const;

function getCardThemeIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % CARD_THEMES.length;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { isInWishlist, toggleWishlist, hydrated } = useStore();
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [quickBuyOpen, setQuickBuyOpen] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const isDev = process.env.NODE_ENV === "development";
  const theme = CARD_THEMES[getCardThemeIndex(product.slug || product.id)]!;

  const wishlisted = hydrated && isInWishlist(product.id);
  const activeColor = product.colors[selectedColorIndex] ?? product.colors[0];
  const primaryImageUrl =
    activeColor?.image ?? product.images[0]?.url ?? "";
  const primaryImageAlt = product.images[0]?.alt ?? product.name;
  const secondaryImage =
    product.images.length > 1 &&
    (!activeColor?.image || activeColor.image === product.images[0]?.url)
      ? product.images[1]
      : undefined;

  return (
    <>
      <article
        className={cn(
          "group relative flex flex-col overflow-hidden rounded-[20px] border-2 bg-white p-2 shadow-[0_6px_18px_rgba(22,119,187,0.07)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(35,153,220,0.16)] sm:rounded-[24px] sm:p-2.5",
          theme.border,
        )}
        onMouseEnter={() => setHasHovered(true)}
      >
        {/* Multi-Colour Top Editorial Stripe */}
        <span
          aria-hidden="true"
          className={cn(
            "mb-1.5 block h-1.5 w-full rounded-full sm:mb-2",
            theme.topBar,
          )}
        />

        {/* Crisp Editorial Lookbook Image Frame */}
        <div
          className={cn(
            "relative aspect-[3/4] w-full overflow-hidden rounded-[14px] ring-1 sm:rounded-[18px]",
            theme.stage,
            theme.ring,
          )}
        >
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
                priority={priority}
                unoptimized={isDev}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className={cn(
                  "object-cover object-top brightness-[1.03] saturate-[1.08] transition-transform duration-500 ease-out",
                  !secondaryImage && "group-hover:scale-[1.04]",
                )}
              />
            ) : null}

            {secondaryImage ? (
              <Image
                src={secondaryImage.url}
                alt={secondaryImage.alt}
                fill
                loading={hasHovered || priority ? "eager" : "lazy"}
                unoptimized={isDev}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="z-10 bg-white object-cover object-top brightness-[1.03] saturate-[1.08] opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.04] group-hover:opacity-100"
              />
            ) : null}
          </Link>

          {/* Subtle Theme-Tinted Bottom Vignette */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-gradient-to-t to-transparent",
              theme.tint,
            )}
          />

          {/* Vibrant Editorial Badges */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-wrap gap-1.5">
            {product.newArrival ? (
              <span className="rounded-full bg-[#EF3D45] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase shadow-xs">
                New
              </span>
            ) : product.bestseller ? (
              <span className="rounded-full bg-[#FFD52E] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#242424] uppercase shadow-xs">
                Bestseller
              </span>
            ) : null}
          </div>

          {/* Wishlist Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => toggleWishlist(product)}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={wishlisted}
            className={cn(
              "absolute top-2.5 right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border shadow-xs transition-colors cursor-pointer",
              wishlisted
                ? "border-[#EF3D45] bg-[#EF3D45] text-white"
                : "border-[#DCEEF9] bg-white/95 text-[#242424] hover:border-[#EF3D45] hover:text-[#EF3D45]",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", wishlisted && "fill-current")} />
          </motion.button>
        </div>

        {/* Structured Theme Card Metadata & Quick Add */}
        <div className="flex flex-1 flex-col px-0.5 pt-2.5 pb-0.5 sm:px-1 sm:pt-3">
          <Link
            href={`/product/${product.slug}`}
            className="line-clamp-1 text-xs font-extrabold text-[#242424] transition-colors group-hover:text-[#1677BB] sm:text-[15px]"
          >
            {product.name}
          </Link>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 sm:mt-1.5">
            <PriceDisplay
              price={product.price}
              originalPrice={product.originalPrice}
              size="sm"
            />
            <RatingDisplay
              rating={product.rating}
              reviewCount={product.reviewCount}
              compact
            />
          </div>

          {/* Colour Swatches + Compact Size Pill Strip */}
          <div className="mt-2 flex items-center justify-between gap-1.5 rounded-xl bg-[#F4F8FB] px-2 py-1 sm:mt-2.5 sm:gap-2 sm:px-2.5 sm:py-1.5">
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5" aria-label="Available colours">
              {product.colors.map((color, idx) => {
                const isSelected = idx === selectedColorIndex;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColorIndex(idx)}
                    title={color.name}
                    aria-label={`Select ${color.name}`}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex h-4.5 w-4.5 items-center justify-center rounded-full border p-[1.5px] transition-all cursor-pointer",
                      isSelected
                        ? "border-[#2399DC] ring-1 ring-[#2399DC]"
                        : "border-transparent hover:border-[#2399DC]/50",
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

            <span className="truncate rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1677BB] border border-[#DCEEF9]">
              {product.sizes.length > 1
                ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}`
                : product.sizes[0]}
            </span>
          </div>

          {/* Always-Consistent Theme Quick Add CTA */}
          {product.stock > 0 ? (
            <button
              type="button"
              onClick={() => setQuickBuyOpen(true)}
              className={cn(
                "mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold tracking-wide uppercase transition-colors cursor-pointer",
                theme.cta,
              )}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              <span>Quick Add</span>
            </button>
          ) : (
            <span className="mt-2.5 flex w-full items-center justify-center rounded-xl bg-[#F4F4F5] py-2 text-[11px] font-bold tracking-wider text-[#71717A] uppercase">
              Out of Stock
            </span>
          )}
        </div>
      </article>

      <QuickBuyModal
        product={quickBuyOpen ? product : null}
        initialColorIndex={selectedColorIndex}
        onClose={() => setQuickBuyOpen(false)}
      />
    </>
  );
}
