"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { filterAndSortProducts } from "@/data/products";
import type {
  ColorFamilySlug,
  Product,
  ProductCategorySlug,
  ShopFilterState,
  SortOption,
} from "@/types/storefront";
import { FilterSidebar } from "@/components/products/filter-sidebar";
import { MobileFilterDrawer } from "@/components/products/mobile-filter-drawer";
import { ProductGrid } from "@/components/products/product-grid";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

const PAGE_SIZE = 24;

interface ShopCatalogProps {
  products: Product[];
  hideCategories?: boolean;
  initialColorFamily?: ColorFamilySlug | "all";
  initialGender?: ShopFilterState["gender"];
  initialSort?: SortOption;
}

export function ShopCatalog({
  products,
  hideCategories = false,
  initialColorFamily = "all",
  initialGender = "all",
  initialSort = "featured",
}: ShopCatalogProps) {
  const [filters, setFilters] = useState<ShopFilterState>({
    categories: [],
    gender: initialGender,
    sizes: [],
    colors: [],
    colorFamily: initialColorFamily,
    priceRange: "all",
    inStockOnly: false,
    sort: initialSort,
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const filteredProducts = useMemo(
    () => filterAndSortProducts(products, filters),
    [products, filters],
  );

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredProducts.length;

  const activeFilterCount =
    (hideCategories ? 0 : filters.categories.length) +
    (filters.gender !== "all" ? 1 : 0) +
    (filters.colorFamily !== "all" ? 1 : 0) +
    filters.sizes.length +
    filters.colors.length +
    (filters.priceRange !== "all" ? 1 : 0) +
    (filters.inStockOnly ? 1 : 0);

  function toggleCategory(slug: ProductCategorySlug) {
    setFilters((prev) => ({
      ...prev,
      categories: prev.categories.includes(slug)
        ? prev.categories.filter((c) => c !== slug)
        : [...prev.categories, slug],
    }));
    setVisibleCount(PAGE_SIZE);
  }

  function toggleSize(size: string) {
    setFilters((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size],
    }));
    setVisibleCount(PAGE_SIZE);
  }

  function toggleColor(colorName: string) {
    setFilters((prev) => ({
      ...prev,
      colors: prev.colors.includes(colorName)
        ? prev.colors.filter((c) => c !== colorName)
        : [...prev.colors, colorName],
    }));
    setVisibleCount(PAGE_SIZE);
  }

  function clearAllFilters() {
    setFilters((prev) => ({
      categories: [],
      gender: "all",
      sizes: [],
      colors: [],
      colorFamily: "all",
      priceRange: "all",
      inStockOnly: false,
      sort: prev.sort,
    }));
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <div className="lg:grid lg:grid-cols-[260px_1fr] lg:items-start lg:gap-8">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block" aria-label="Product filters">
        <div className="sticky top-24">
          <FilterSidebar
            filters={filters}
            onToggleCategory={toggleCategory}
            onChangeGender={(gender) => {
              setFilters((prev) => ({ ...prev, gender }));
              setVisibleCount(PAGE_SIZE);
            }}
            onChangeColorFamily={(colorFamily) => {
              setFilters((prev) => ({ ...prev, colorFamily }));
              setVisibleCount(PAGE_SIZE);
            }}
            onToggleSize={toggleSize}
            onToggleColor={toggleColor}
            onChangePriceRange={(priceRange) => {
              setFilters((prev) => ({ ...prev, priceRange }));
              setVisibleCount(PAGE_SIZE);
            }}
            onToggleInStockOnly={() => {
              setFilters((prev) => ({
                ...prev,
                inStockOnly: !prev.inStockOnly,
              }));
              setVisibleCount(PAGE_SIZE);
            }}
            onClearAll={clearAllFilters}
            hideCategories={hideCategories}
          />
        </div>
      </aside>

      {/* Main Grid */}
      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-y border-border py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-white px-3 py-1.5 text-xs font-medium text-charcoal hover:border-charcoal lg:hidden cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            <p className="text-xs text-muted">
              Showing{" "}
              <span className="font-semibold text-charcoal">
                {visibleProducts.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-charcoal">
                {filteredProducts.length}
              </span>{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </p>
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
            <label htmlFor="catalog-sort" className="text-xs text-muted">
              Sort by
            </label>
            <select
              id="catalog-sort"
              value={filters.sort}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  sort: e.target.value as SortOption,
                }))
              }
              className="rounded-xl border border-[#DCEEF9] bg-white px-3 py-1.5 text-xs font-semibold text-[#242424] focus:border-[#2399DC] focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="bestselling">Bestselling</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {visibleProducts.length > 0 ? (
          <>
            <ProductGrid
              products={visibleProducts}
              columns={3}
              priorityCount={3}
            />

            {hasMore ? (
              <div className="mt-10 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  Load More Products ({filteredProducts.length - visibleCount}{" "}
                  remaining)
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState
            title="No matching products"
            description="Try adjusting or clearing one of your filters to browse more styles."
            actionLabel="Clear All Filters"
            onAction={clearAllFilters}
          />
        )}
      </div>

      <MobileFilterDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        resultCount={filteredProducts.length}
        filters={filters}
        onToggleCategory={toggleCategory}
        onChangeGender={(gender) =>
          setFilters((prev) => ({ ...prev, gender }))
        }
        onChangeColorFamily={(colorFamily) =>
          setFilters((prev) => ({ ...prev, colorFamily }))
        }
        onToggleSize={toggleSize}
        onToggleColor={toggleColor}
        onChangePriceRange={(priceRange) =>
          setFilters((prev) => ({ ...prev, priceRange }))
        }
        onToggleInStockOnly={() =>
          setFilters((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
        }
        onClearAll={clearAllFilters}
        hideCategories={hideCategories}
      />
    </div>
  );
}
