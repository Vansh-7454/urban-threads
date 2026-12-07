import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CartClient } from "@/components/cart/cart-client";
import { RecentlyViewed } from "@/components/products/recently-viewed";

export const metadata: Metadata = {
  title: "Shopping Bag",
  description: "Review your selected URBAN THREADS pieces before checkout.",
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Breadcrumbs items={[{ label: "Shopping Bag" }]} />

      <header className="mb-8 rounded-3xl bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] p-6 text-white shadow-sm sm:mb-10 sm:p-8">
        <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#242424] uppercase">
          Order Review
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-white sm:text-5xl">
          Shopping <span className="font-script text-[#FFD52E]">Bag</span>
        </h1>
        <p className="mt-2 text-sm text-[#E8F5FC]">
          Live product pricing and variant availability verified from our live
          catalog.
        </p>
      </header>

      <CartClient />
      <RecentlyViewed />
    </div>
  );
}
