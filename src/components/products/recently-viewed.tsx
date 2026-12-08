"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { ApiResponse } from "@/types";
import type { Product } from "@/types/storefront";
import { ProductGrid } from "@/components/products/product-grid";

const RECENTLY_VIEWED_KEY = "urban_threads_recently_viewed_v1";

interface RecentlyViewedProps {
  currentProduct?: Product;
  showRecommendations?: boolean;
}

export function RecentlyViewed({
  currentProduct,
  showRecommendations = true,
}: RecentlyViewedProps) {
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [shouldFetch, setShouldFetch] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentProduct) {
      try {
        const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
        const existing: string[] = raw ? (JSON.parse(raw) as string[]) : [];
        const filtered = existing.filter(
          (slug) => slug !== currentProduct.slug,
        );
        const updated = [currentProduct.slug, ...filtered].slice(0, 8);
        window.localStorage.setItem(
          RECENTLY_VIEWED_KEY,
          JSON.stringify(updated),
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [currentProduct]);

  useEffect(() => {
    if (shouldFetch) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShouldFetch(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldFetch(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldFetch]);

  useEffect(() => {
    if (!shouldFetch) return;
    let cancelled = false;

    async function hydrate() {
      let recentSlugs: string[] = [];
      try {
        const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
        const existing: string[] = raw ? (JSON.parse(raw) as string[]) : [];
        recentSlugs = currentProduct
          ? existing.filter((slug) => slug !== currentProduct.slug)
          : existing;
      } catch {
        recentSlugs = [];
      }

      try {
        const params = new URLSearchParams();
        if (currentProduct?.slug) {
          params.set("currentSlug", currentProduct.slug);
        }
        if (recentSlugs.length > 0) {
          params.set("recentSlugs", recentSlugs.join(","));
        }
        params.set("limit", "4");

        const res = await fetch(`/api/recommendations?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const payload = (await res.json()) as ApiResponse<{
          recentlyViewed: Product[];
          recommended: Product[];
        }>;
        if (!payload.success || cancelled) return;

        setRecentProducts(payload.data.recentlyViewed ?? []);
        setRecommendedProducts(
          showRecommendations ? (payload.data.recommended ?? []) : [],
        );
      } catch {
        // Non-critical storefront suggestion fetch
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [currentProduct, showRecommendations, shouldFetch]);

  if (recentProducts.length === 0 && recommendedProducts.length === 0) {
    return <div ref={sentinelRef} aria-hidden="true" className="h-1 w-full" />;
  }

  return (
    <div className="space-y-12">
      {recentProducts.length > 0 ? (
        <section className="mt-14 border-t border-blush/50 pt-10">
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Continue Browsing
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Recently Viewed
          </h2>
          <ProductGrid products={recentProducts} columns={4} className="mt-6" />
        </section>
      ) : null}

      {showRecommendations && recommendedProducts.length > 0 ? (
        <section className="mt-12 border-t border-blush/50 pt-10">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            <Sparkles className="h-3.5 w-3.5 text-caramel" />
            <span>Curated For Your Wardrobe</span>
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Recommended For You
          </h2>
          <ProductGrid
            products={recommendedProducts}
            columns={4}
            className="mt-6"
          />
        </section>
      ) : null}
    </div>
  );
}
