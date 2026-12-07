import { Suspense } from "react";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { SearchPageClient } from "@/components/products/search-page-client";
import { ProductGridSkeleton } from "@/components/ui/loading-skeleton";

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search the URBAN THREADS collection by garment type, natural fabric, or colour.",
};

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Breadcrumbs items={[{ label: "Search" }]} />

      <header className="mb-8 rounded-3xl bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] p-6 text-white shadow-sm sm:p-8">
        <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#242424] uppercase shadow-2xs">
          Catalog Discovery
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-white sm:text-5xl">
          Search <span className="font-script text-[#FFD52E]">Urban Threads</span>
        </h1>
      </header>

      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <SearchPageClient />
      </Suspense>
    </div>
  );
}
