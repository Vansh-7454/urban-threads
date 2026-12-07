"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Product } from "@/types/storefront";
import { ProductGrid } from "@/components/products/product-grid";
import { cn } from "@/lib/utils";

interface ShowroomSwatch {
  id: string;
  label: string;
  hex: string;
  matchTerms: string[];
}

const SHOWROOM_SWATCHES: ShowroomSwatch[] = [
  { id: "blue", label: "Sky & Indigo", hex: "#2399DC", matchTerms: ["navy", "indigo", "sky", "blue"] },
  { id: "red", label: "Burgundy & Red", hex: "#EF3D45", matchTerms: ["burgundy", "plum", "wine", "terracotta", "red", "mauve"] },
  { id: "white", label: "Crisp White", hex: "#FFFFFF", matchTerms: ["ivory", "ecru", "white", "cream"] },
  { id: "beige", label: "Warm Sand", hex: "#D8C9B5", matchTerms: ["sand", "stone", "oatmeal", "ecru"] },
  { id: "green", label: "Sage & Olive", hex: "#689F77", matchTerms: ["olive", "sage", "green"] },
  { id: "black", label: "Charcoal Black", hex: "#242424", matchTerms: ["charcoal", "black"] },
  { id: "yellow", label: "Earth & Gold", hex: "#FFD52E", matchTerms: ["sand", "terracotta", "camel", "mustard", "yellow"] },
  { id: "lavender", label: "Soft Pastel", hex: "#D9C6EA", matchTerms: ["lavender", "mauve", "ivory"] },
];

export function ShopByColour({ products }: { products: Product[] }) {
  const [selectedId, setSelectedId] = useState("blue");
  const activeSwatch =
    SHOWROOM_SWATCHES.find((s) => s.id === selectedId) ?? SHOWROOM_SWATCHES[0]!;

  const matchingProducts = useMemo(() => {
    const matched = products.filter((p) =>
      p.colors.some((c) =>
        activeSwatch.matchTerms.some((term) =>
          c.name.toLowerCase().includes(term),
        ),
      ),
    );
    return (matched.length > 0 ? matched : products).slice(0, 4);
  }, [products, activeSwatch]);

  return (
    <section className="border-y border-[#DCEEF9] bg-[#E8F5FC]/55">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-[#1677BB] uppercase">
              Colour Edit
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
              Shop by Colour
            </h2>
          </div>

          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1677BB] hover:underline"
          >
            Explore Full Palette
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div
          className="mt-7 flex flex-nowrap items-center gap-2.5 overflow-x-auto pb-2 sm:flex-wrap sm:gap-3 sm:overflow-visible sm:pb-0"
          role="tablist"
          aria-label="Filter showcase by colour"
        >
          {SHOWROOM_SWATCHES.map((swatch) => {
            const isSelected = swatch.id === selectedId;
            return (
              <button
                key={swatch.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(swatch.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all sm:gap-2.5 sm:px-4 sm:py-2 cursor-pointer",
                  isSelected
                    ? "border-[#1677BB] bg-[#1677BB] text-white shadow-sm"
                    : "border-[#DCEEF9] bg-white text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]",
                )}
              >
                <span
                  className="h-4 w-4 rounded-full border border-black/15"
                  style={{ backgroundColor: swatch.hex }}
                />
                <span>{swatch.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          <ProductGrid products={matchingProducts} columns={4} />
        </div>
      </div>
    </section>
  );
}
