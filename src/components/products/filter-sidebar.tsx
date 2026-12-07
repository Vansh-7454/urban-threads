"use client";

import { COLOR_FAMILIES, STORE_CATEGORIES } from "@/data/categories";
import { ALL_AVAILABLE_COLORS, ALL_AVAILABLE_SIZES } from "@/data/products";
import type {
  ColorFamilySlug,
  ProductCategorySlug,
  ShopFilterState,
} from "@/types/storefront";
import { cn } from "@/lib/utils";

const PRICE_RANGES: Array<{
  value: ShopFilterState["priceRange"];
  label: string;
}> = [
  { value: "all", label: "All Prices" },
  { value: "under-1500", label: "Under ₹1,500" },
  { value: "1500-3000", label: "₹1,500 – ₹3,000" },
  { value: "3000-5000", label: "₹3,000 – ₹5,000" },
  { value: "above-5000", label: "Above ₹5,000" },
];

interface FilterSidebarProps {
  filters: ShopFilterState;
  onToggleCategory: (slug: ProductCategorySlug) => void;
  onChangeGender: (gender: ShopFilterState["gender"]) => void;
  onChangeColorFamily: (family: ColorFamilySlug | "all") => void;
  onToggleSize: (size: string) => void;
  onToggleColor: (colorName: string) => void;
  onChangePriceRange: (range: ShopFilterState["priceRange"]) => void;
  onToggleInStockOnly: () => void;
  onClearAll: () => void;
  hideCategories?: boolean;
}

export function FilterSidebar({
  filters,
  onToggleCategory,
  onChangeGender,
  onChangeColorFamily,
  onToggleSize,
  onToggleColor,
  onChangePriceRange,
  onToggleInStockOnly,
  onClearAll,
  hideCategories = false,
}: FilterSidebarProps) {
  const hasActiveFilters =
    (!hideCategories && filters.categories.length > 0) ||
    filters.gender !== "all" ||
    filters.colorFamily !== "all" ||
    filters.sizes.length > 0 ||
    filters.colors.length > 0 ||
    filters.priceRange !== "all" ||
    filters.inStockOnly;

  return (
    <div className="space-y-4 rounded-2xl border-2 border-[#DCEEF9] bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-[#DCEEF9] pb-2.5">
        <h2 className="text-xs font-extrabold tracking-wider text-[#1677BB] uppercase">
          Filters
        </h2>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-bold text-[#EF3D45] hover:underline cursor-pointer"
          >
            Clear All
          </button>
        ) : null}
      </div>

      {/* Gender */}
      <section>
        <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-charcoal uppercase">
          Gender
        </h3>
        <div className="flex gap-1.5">
          {(["all", "men", "women"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onChangeGender(g)}
              className={cn(
                "flex-1 rounded-full border py-1.5 text-xs font-bold capitalize transition-colors cursor-pointer",
                filters.gender === g
                  ? "border-[#1677BB] bg-[#1677BB] text-white"
                  : "border-[#DCEEF9] bg-white text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]",
              )}
            >
              {g}
            </button>
          ))}
        </div>
      </section>

      {/* Categories (Compact 2-Column Pills) */}
      {!hideCategories ? (
        <section>
          <h3 className="mb-2 text-[11px] font-extrabold tracking-wider text-[#242424] uppercase">
            Category
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {STORE_CATEGORIES.filter(
              (c) => c.slug !== "men" && c.slug !== "women",
            ).map((category) => {
              const checked = filters.categories.includes(category.slug);
              return (
                <button
                  key={category.slug}
                  type="button"
                  onClick={() => onToggleCategory(category.slug)}
                  aria-pressed={checked}
                  className={cn(
                    "truncate rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer",
                    checked
                      ? "border-[#1677BB] bg-[#1677BB] text-white"
                      : "border-[#DCEEF9] bg-[#F8FBFE] text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]",
                  )}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Colour Family */}
      <section>
        <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-charcoal uppercase">
          Colour Family
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChangeColorFamily("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
              filters.colorFamily === "all"
                ? "border-[#1677BB] bg-[#1677BB] text-white"
                : "border-[#DCEEF9] bg-white text-[#242424] hover:border-[#2399DC]",
            )}
          >
            All
          </button>
          {COLOR_FAMILIES.map((family) => {
            const active = filters.colorFamily === family.slug;
            return (
              <button
                key={family.slug}
                type="button"
                onClick={() =>
                  onChangeColorFamily(active ? "all" : family.slug)
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
                  active
                    ? "border-[#1677BB] bg-[#E8F5FC] text-[#1677BB]"
                    : "border-[#DCEEF9] bg-white text-[#525252] hover:border-[#2399DC] hover:text-[#242424]",
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: family.hex }}
                />
                <span>{family.name.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Price (Compact Wrap Pills) */}
      <section>
        <h3 className="mb-2 text-[11px] font-extrabold tracking-wider text-[#242424] uppercase">
          Price
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_RANGES.map((range) => {
            const active = filters.priceRange === range.value;
            return (
              <button
                key={range.value}
                type="button"
                onClick={() => onChangePriceRange(range.value)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-bold transition-colors cursor-pointer",
                  active
                    ? "border-[#FFD52E] bg-[#FFD52E] text-[#242424] shadow-2xs"
                    : "border-[#DCEEF9] bg-white text-[#525252] hover:border-[#2399DC] hover:text-[#242424]",
                )}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Size */}
      <section>
        <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-charcoal uppercase">
          Size
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {ALL_AVAILABLE_SIZES.map((size) => {
            const active = filters.sizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => onToggleSize(size)}
                aria-pressed={active}
                className={cn(
                  "min-w-10 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                  active
                    ? "border-[#1677BB] bg-[#1677BB] text-white"
                    : "border-[#DCEEF9] bg-white text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]",
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
      </section>

      {/* Specific Shades (Compact Horizontal Wrap Swatch Chips) */}
      <section>
        <h3 className="mb-2 text-[11px] font-extrabold tracking-wider text-[#242424] uppercase">
          Shade
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {ALL_AVAILABLE_COLORS.map((color) => {
            const active = filters.colors.includes(color.name);
            return (
              <button
                key={color.name}
                type="button"
                onClick={() => onToggleColor(color.name)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-[#1677BB] bg-[#E8F5FC] text-[#1677BB]"
                    : "border-[#DCEEF9] bg-white text-[#525252] hover:border-[#2399DC] hover:text-[#242424]",
                )}
              >
                <span
                  className={cn(
                    "h-3 w-3 shrink-0 rounded-full border",
                    active ? "border-[#1677BB]" : "border-black/20",
                  )}
                  style={{ backgroundColor: color.hex }}
                />
                <span>{color.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Availability */}
      <section className="border-t border-[#DCEEF9] pt-3">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#242424]">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={onToggleInStockOnly}
            className="h-4 w-4 rounded accent-[#1677BB]"
          />
          <span>In Stock Only</span>
        </label>
      </section>
    </div>
  );
}
