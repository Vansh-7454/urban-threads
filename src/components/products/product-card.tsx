"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import type { Product } from "@/types/storefront";
import { useStore } from "@/context/store-context";
import { PriceDisplay } from "@/components/products/price-display";
import { RatingDisplay } from "@/components/products/rating-display";
import { cn } from "@/lib/utils";

const QuickBuyModal = dynamic(
  () =>
    import("@/components/products/quick-buy-modal").then(
      (mod) => mod.QuickBuyModal,
    ),
  { ssr: false },
);

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface GarmentCardPalette {
  cardBg: string;
  border: string;
  borderHover: string;
  stageBg: string;
  ctaBg: string;
  ctaText: string;
  ctaHoverBg: string;
  sizeBorder: string;
}

function parseHexToRgb(hex: string | undefined): Rgb {
  const cleaned = (hex ?? "").trim().replace(/^#/, "");
  const full =
    cleaned.length === 3
      ? cleaned
        .split("")
        .map((ch) => ch + ch)
        .join("")
      : cleaned;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 35, g: 153, b: 220 };
  }

  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  const wA = 1 - weightB;
  return {
    r: a.r * wA + b.r * weightB,
    g: a.g * wA + b.g * weightB,
    b: a.b * wA + b.b * weightB,
  };
}

const WHITE_RGB: Rgb = { r: 255, g: 255, b: 255 };
const DARK_INK_RGB: Rgb = { r: 24, g: 24, b: 28 };
const CHAMPAGNE_RGB: Rgb = { r: 196, g: 176, b: 146 };

function buildGarmentCardPalette(hex: string | undefined): GarmentCardPalette {
  const raw = parseHexToRgb(hex);
  const luminance = 0.299 * raw.r + 0.587 * raw.g + 0.114 * raw.b;

  // Very light garments (ivory/white/ecru) use a warm champagne anchor so the card stays crisp and luxurious
  const anchor = luminance > 224 ? mixRgb(raw, CHAMPAGNE_RGB, 0.72) : raw;
  const anchorLum = 0.299 * anchor.r + 0.587 * anchor.g + 0.114 * anchor.b;

  const cardBg = toHex(mixRgb(anchor, WHITE_RGB, 0.91));
  const stageBg = toHex(mixRgb(anchor, WHITE_RGB, 0.85));
  const border = toHex(mixRgb(anchor, WHITE_RGB, 0.58));
  const borderHover = toHex(mixRgb(anchor, WHITE_RGB, 0.28));
  const ctaBg = toHex(mixRgb(anchor, WHITE_RGB, 0.81));
  const ctaText = toHex(
    anchorLum > 140
      ? mixRgb(anchor, DARK_INK_RGB, 0.62)
      : mixRgb(anchor, DARK_INK_RGB, 0.35),
  );
  const ctaHoverBg = toHex(
    anchorLum > 165 ? mixRgb(anchor, DARK_INK_RGB, 0.35) : anchor,
  );
  const sizeBorder = toHex(mixRgb(anchor, WHITE_RGB, 0.68));

  return {
    cardBg,
    border,
    borderHover,
    stageBg,
    ctaBg,
    ctaText,
    ctaHoverBg,
    sizeBorder,
  };
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { isInWishlist, toggleWishlist, hydrated } = useStore();
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [quickBuyOpen, setQuickBuyOpen] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [isCtaHovered, setIsCtaHovered] = useState(false);
  const isDev = process.env.NODE_ENV === "development";

  const wishlisted = hydrated && isInWishlist(product.id);
  const activeColor = product.colors[selectedColorIndex] ?? product.colors[0];
  const palette = buildGarmentCardPalette(activeColor?.hex);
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
        className="group relative flex flex-col overflow-hidden rounded-[20px] border-2 p-2 shadow-[0_6px_18px_rgba(36,36,36,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(36,36,36,0.12)] sm:rounded-[24px] sm:p-2.5"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: isCardHovered ? palette.borderHover : palette.border,
        }}
        onMouseEnter={() => {
          setHasHovered(true);
          setIsCardHovered(true);
        }}
        onMouseLeave={() => setIsCardHovered(false)}
      >
        {/* Crisp Editorial Lookbook Image Frame */}
        <div
          className="relative aspect-[3/4] w-full overflow-hidden rounded-[14px] ring-1 transition-colors duration-300 sm:rounded-[18px]"
          style={{
            backgroundColor: palette.stageBg,
            boxShadow: `inset 0 0 0 1px ${palette.border}`,
          }}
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
                quality={78}
                unoptimized={isDev || primaryImageUrl.startsWith("/api/media/")}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className={cn(
                  "object-cover object-top contrast-[1.03] saturate-[1.04] transition-transform duration-500 ease-out",
                  !secondaryImage && "group-hover:scale-[1.04]",
                )}
              />
            ) : null}

            {secondaryImage && hasHovered ? (
              <Image
                src={secondaryImage.url}
                alt={secondaryImage.alt}
                fill
                quality={78}
                loading="eager"
                unoptimized={isDev || secondaryImage.url.startsWith("/api/media/")}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="z-10 bg-white object-cover object-top contrast-[1.03] saturate-[1.04] opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.04] group-hover:opacity-100"
              />
            ) : null}
          </Link>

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
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={wishlisted}
            className={cn(
              "absolute top-2.5 right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border shadow-xs transition-all active:scale-90 cursor-pointer",
              wishlisted
                ? "border-[#EF3D45] bg-[#EF3D45] text-white"
                : "border-[#DCEEF9] bg-white/95 text-[#242424] hover:border-[#EF3D45] hover:text-[#EF3D45]",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", wishlisted && "fill-current")} />
          </button>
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
          <div className="mt-2 flex items-center justify-between gap-1.5 rounded-xl bg-white/80 px-2 py-1 sm:mt-2.5 sm:gap-2 sm:px-2.5 sm:py-1.5">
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
                        ? "border-[#242424] ring-1 ring-[#242424]/40"
                        : "border-transparent hover:border-[#242424]/40",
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

            <span
              className="truncate rounded-full border bg-white px-2 py-0.5 text-[10px] font-bold"
              style={{
                borderColor: palette.sizeBorder,
                color: palette.ctaText,
              }}
            >
              {product.sizes.length > 1
                ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}`
                : product.sizes[0]}
            </span>
          </div>

          {/* Always-Consistent Garment-Tinted Quick Add CTA */}
          {product.stock > 0 ? (
            <button
              type="button"
              onClick={() => setQuickBuyOpen(true)}
              onMouseEnter={() => setIsCtaHovered(true)}
              onMouseLeave={() => setIsCtaHovered(false)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold tracking-wide uppercase transition-colors duration-200 cursor-pointer"
              style={{
                backgroundColor: isCtaHovered ? palette.ctaHoverBg : palette.ctaBg,
                color: isCtaHovered ? "#FFFFFF" : palette.ctaText,
              }}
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

      {quickBuyOpen ? (
        <QuickBuyModal
          product={product}
          initialColorIndex={selectedColorIndex}
          onClose={() => setQuickBuyOpen(false)}
        />
      ) : null}
    </>
  );
}
