"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Search } from "lucide-react";
import { toStorefrontProduct, type SerializedProduct } from "@/types/catalog";
import type { Product } from "@/types/storefront";
import { SearchBar } from "@/components/layout/search-bar";
import { ProductGrid } from "@/components/products/product-grid";
import { ProductGridSkeleton } from "@/components/ui/loading-skeleton";
import { EmptyState } from "@/components/ui/empty-state";

const POPULAR_SEARCHES = [
  "Linen Shirt",
  "Supima",
  "Hoodie",
  "Selvedge Jeans",
  "Ecru",
  "Jacket",
  "Canvas Tote",
];

export function SearchPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    const trimmed = query.trim();

    async function loadProducts() {
      setLoading(true);
      setError(null);
      try {
        const endpoint = trimmed
          ? `/api/products?search=${encodeURIComponent(trimmed)}&limit=24`
          : `/api/products?featured=true&limit=8`;

        const res = await fetch(endpoint, { signal: controller.signal });
        const json = (await res.json()) as {
          success: boolean;
          products?: SerializedProduct[];
          error?: { message?: string };
        };

        if (!res.ok || !json.success) {
          throw new Error(
            json.error?.message ?? "Unable to fetch search results.",
          );
        }

        setProducts((json.products ?? []).map(toStorefrontProduct));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load search results right now.",
        );
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }

    loadProducts();
    return () => controller.abort();
  }, [query]);

  function handleSearch(nextQuery: string) {
    setQuery(nextQuery);
    const trimmed = nextQuery.trim();
    router.replace(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search",
      { scroll: false },
    );
  }

  return (
    <div>
      <div className="max-w-2xl">
        <SearchBar
          initialQuery={query}
          onSearchSubmit={handleSearch}
          placeholder="Search by garment, fabric, or colour (e.g. linen, terracotta, jeans)..."
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Popular:</span>
          {POPULAR_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => handleSearch(term)}
              className="border border-border bg-surface px-3 py-1 text-xs text-primary transition-colors hover:border-primary cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-12">
        {loading ? (
          <ProductGridSkeleton count={4} />
        ) : error ? (
          <EmptyState
            icon={<AlertCircle className="h-5 w-5 text-accent" />}
            title="Unable to search catalog"
            description={error}
            actionLabel="Try Again"
            onAction={() => handleSearch(query)}
          />
        ) : !query.trim() ? (
          products.length > 0 ? (
            <div>
              <div className="mb-6 flex items-center justify-between border-b border-border pb-3">
                <h2 className="font-serif text-2xl font-medium text-primary">
                  Featured Wardrobe Pieces
                </h2>
                <span className="text-xs text-muted">
                  Enter a keyword above to search
                </span>
              </div>
              <ProductGrid products={products} />
            </div>
          ) : (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No featured products yet"
              description="Seed the MongoDB catalog to explore URBAN THREADS products."
              actionLabel="Browse Shop"
              actionHref="/shop"
            />
          )
        ) : products.length > 0 ? (
          <div>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <p className="text-sm text-muted">
                Showing{" "}
                <span className="font-medium text-primary">
                  {products.length}
                </span>{" "}
                {products.length === 1 ? "result" : "results"} for &ldquo;
                <span className="font-medium text-primary">{query.trim()}</span>
                &rdquo;
              </p>
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="text-xs font-medium tracking-[0.12em] text-accent uppercase underline underline-offset-4 hover:text-accent-hover cursor-pointer"
              >
                Clear Search
              </button>
            </div>
            <ProductGrid products={products} />
          </div>
        ) : (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title={`No results for "${query.trim()}"`}
            description="We couldn't find any active pieces matching your search. Try a broader term like linen, cotton, or jeans."
            actionLabel="Clear Search"
            onAction={() => handleSearch("")}
          />
        )}
      </div>
    </div>
  );
}
