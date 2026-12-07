import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { isMongoConfigured } from "@/config/env";
import { STORE_CATEGORIES } from "@/data/categories";
import { getActiveCategories } from "@/lib/services/categories";
import { getActiveStorefrontCampaigns } from "@/lib/services/campaigns";
import { fetchShopCatalog } from "@/lib/services/storefront";
import type { ColorFamilySlug, SortOption } from "@/types/storefront";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PromotionalBanner } from "@/components/home/promotional-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { ShopCatalog } from "@/components/products/shop-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All",
  description:
    "Explore the complete Urban Threads showroom — Supima tees, pique polos, pure linen shirts, dresses, trousers, jeans, hoodies, jackets, and accessories.",
  alternates: { canonical: "/shop" },
  openGraph: {
    title: "Shop All Pieces | URBAN THREADS",
    description:
      "Explore contemporary Indian menswear, womenswear, and everyday accessories.",
    type: "website",
  },
};

interface ShopPageProps {
  searchParams: Promise<{ colorFamily?: string; gender?: string; sort?: string }>;
}

const VALID_SORT_OPTIONS = new Set<string>([
  "featured",
  "newest",
  "bestselling",
  "price-asc",
  "price-desc",
  "rating",
]);

const VALID_COLOR_FAMILIES = new Set<string>([
  "whites-neutrals",
  "blues",
  "greens",
  "reds-burgundy",
  "earth-tones",
  "black-grey",
]);

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const { colorFamily: rawColor, gender: rawGender, sort: rawSort } =
    await searchParams;
  const [{ data: products, error }, dbCategories, shopCampaigns] =
    await Promise.all([
      fetchShopCatalog(),
      isMongoConfigured()
        ? getActiveCategories().catch(() => [])
        : Promise.resolve([]),
      getActiveStorefrontCampaigns("SHOP_SPOTLIGHT"),
    ]);

  const categoryLinks =
    dbCategories.length > 0
      ? dbCategories.map((c) => ({
          slug: c.slug,
          label: c.name.replace("'s Clothing", ""),
        }))
      : STORE_CATEGORIES.map((c) => ({ slug: c.slug, label: c.shortTitle }));

  const initialColorFamily =
    rawColor && VALID_COLOR_FAMILIES.has(rawColor)
      ? (rawColor as ColorFamilySlug)
      : "all";
  const initialGender =
    rawGender === "men" || rawGender === "women" ? rawGender : "all";
  const initialSort: SortOption =
    rawSort && VALID_SORT_OPTIONS.has(rawSort)
      ? (rawSort as SortOption)
      : "featured";

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-[#FFD52E]/25 blur-2xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.16em] text-[#242424] uppercase shadow-xs">
            Complete Storefront
          </span>
          <h1 className="mt-2.5 font-serif text-4xl font-bold text-white sm:text-5xl">
            Shop All <span className="font-script text-[#FFD52E]">Pieces</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#E8F5FC]">
            Contemporary Indian menswear, womenswear, and everyday accessories
            curated in breathable pure cottons and linens.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {categoryLinks.map((cat) => (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className="rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:border-[#FFD52E] hover:bg-[#FFD52E] hover:text-[#242424]"
              >
                {cat.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <PromotionalBanner campaigns={shopCampaigns} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: "Shop All" }]} />

        {error ? (
          <EmptyState
            icon={<AlertCircle className="h-5 w-5 text-plum" />}
            title="Unable to load catalogue"
            description={error}
            actionLabel="Return Home"
            actionHref="/"
          />
        ) : (
          <ShopCatalog
            products={products}
            initialColorFamily={initialColorFamily}
            initialGender={initialGender}
            initialSort={initialSort}
          />
        )}
      </div>
    </div>
  );
}
