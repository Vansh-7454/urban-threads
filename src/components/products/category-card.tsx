import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ProductCategorySlug, StoreCategory } from "@/types/storefront";
import { cn } from "@/lib/utils";

const CATEGORY_TONES: Record<ProductCategorySlug, string> = {
  men: "bg-navy text-white",
  women: "bg-burgundy text-white",
  "t-shirts": "bg-charcoal text-white",
  polos: "bg-navy text-white",
  shirts: "bg-slate text-white",
  tops: "bg-terracotta text-white",
  dresses: "bg-burgundy text-white",
  jeans: "bg-navy text-white",
  trousers: "bg-olive text-white",
  hoodies: "bg-terracotta text-white",
  jackets: "bg-charcoal text-white",
  accessories: "bg-charcoal text-white",
};

export function CategoryCard({ category }: { category: StoreCategory }) {
  const toneClass = CATEGORY_TONES[category.slug] ?? "bg-charcoal text-white";

  return (
    <Link
      href={`/category/${category.slug}`}
      className="group relative block overflow-hidden rounded-sm bg-surface-muted"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden">
        <Image
          src={category.image}
          alt={category.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-charcoal/75 via-charcoal/15 to-transparent"
          aria-hidden
        />

        <span
          className={cn(
            "absolute top-3 left-3 rounded-xs px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
            toneClass,
          )}
        >
          {category.shortTitle}
        </span>

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
          <div>
            <h3 className="font-display text-lg font-bold text-white sm:text-xl">
              {category.name}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-white/80">
              {category.description}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-charcoal transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
