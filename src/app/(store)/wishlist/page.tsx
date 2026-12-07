import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { WishlistClient } from "@/components/products/wishlist-client";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Your saved URBAN THREADS pieces.",
};

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Breadcrumbs items={[{ label: "Wishlist" }]} />

      <header className="mb-8 rounded-3xl bg-gradient-to-r from-[#EF3D45] via-[#2399DC] to-[#1677BB] p-6 text-white shadow-sm sm:mb-10 sm:p-8">
        <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#242424] uppercase">
          Saved Edit
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-white sm:text-5xl">
          Your <span className="font-script text-[#FFD52E]">Wishlist</span>
        </h1>
        <p className="mt-2 text-sm text-[#E8F5FC]">
          Select your preferred colour and size to move saved pieces straight
          into your shopping bag.
        </p>
      </header>

      <WishlistClient />
    </div>
  );
}
