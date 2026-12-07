import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { fetchCategoryCatalog } from "@/lib/services/storefront";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/empty-state";
import { ShopCatalog } from "@/components/products/shop-catalog";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ gender?: string }>;
}

function parseGender(value?: string): "men" | "women" | undefined {
  if (value === "men" || value === "women") return value;
  return undefined;
}

const MEN_SUBCATEGORIES = [
  { label: "All Men", href: "/category/men" },
  { label: "T-shirts", href: "/category/t-shirts?gender=men" },
  { label: "Polos", href: "/category/polos" },
  { label: "Shirts", href: "/category/shirts?gender=men" },
  { label: "Jeans", href: "/category/jeans?gender=men" },
  { label: "Trousers & Shorts", href: "/category/trousers?gender=men" },
  { label: "Hoodies", href: "/category/hoodies?gender=men" },
  { label: "Jackets", href: "/category/jackets?gender=men" },
];

const WOMEN_SUBCATEGORIES = [
  { label: "All Women", href: "/category/women" },
  { label: "Tops & Co-ords", href: "/category/tops" },
  { label: "T-shirts", href: "/category/t-shirts?gender=women" },
  { label: "Shirts", href: "/category/shirts?gender=women" },
  { label: "Dresses", href: "/category/dresses" },
  { label: "Jeans", href: "/category/jeans?gender=women" },
  { label: "Trousers", href: "/category/trousers?gender=women" },
  { label: "Sweatshirts & Jackets", href: "/category/hoodies?gender=women" },
];

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { gender: rawGender } = await searchParams;
  const gender = parseGender(rawGender);
  const { data } = await fetchCategoryCatalog(slug, gender);

  if (!data.category) return { title: "Category" };

  const prefix =
    gender === "men" ? "Men's " : gender === "women" ? "Women's " : "";

  return {
    title: `${prefix}${data.category.name}`,
    description: data.category.description,
    alternates: {
      canonical: `/category/${data.category.slug}`,
    },
    openGraph: {
      title: `${prefix}${data.category.name} | URBAN THREADS`,
      description: data.category.description,
      type: "website",
      ...(data.category.image
        ? { images: [{ url: data.category.image, alt: data.category.name }] }
        : {}),
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { slug } = await params;
  const { gender: rawGender } = await searchParams;
  const gender = parseGender(rawGender);
  const { data, error } = await fetchCategoryCatalog(slug, gender);

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: "Shop", href: "/shop" }]} />
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-plum" />}
          title="Unable to load category"
          description={error}
          actionLabel="Back to Shop"
          actionHref="/shop"
        />
      </div>
    );
  }

  if (!data.category) {
    notFound();
  }

  const displayTitle =
    gender === "men" && data.category.slug !== "men"
      ? `Men's ${data.category.name}`
      : gender === "women" && data.category.slug !== "women"
        ? `Women's ${data.category.name}`
        : data.category.name;

  const subcats =
    gender === "men" || data.category.slug === "men"
      ? MEN_SUBCATEGORIES
      : gender === "women" || data.category.slug === "women"
        ? WOMEN_SUBCATEGORIES
        : null;

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-[#EF3D45]/25 blur-2xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.16em] text-[#242424] uppercase shadow-xs">
            {gender === "men" || data.category.slug === "men"
              ? "Menswear Edit"
              : gender === "women" || data.category.slug === "women"
                ? "Womenswear Edit"
                : "Collection Edit"}
          </span>
          <h1 className="mt-2.5 font-serif text-4xl font-bold text-white sm:text-5xl">
            {displayTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#E8F5FC]">
            {data.category.description}
          </p>

          {subcats ? (
            <div className="mt-6 flex flex-wrap gap-2">
              {subcats.map((sub) => (
                <Link
                  key={sub.href}
                  href={sub.href}
                  className="rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:border-[#FFD52E] hover:bg-[#FFD52E] hover:text-[#242424]"
                >
                  {sub.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: "Shop", href: "/shop" },
            ...(gender && data.category.slug !== gender
              ? [
                  {
                    label: gender === "men" ? "Men" : "Women",
                    href: `/category/${gender}`,
                  },
                ]
              : []),
            { label: displayTitle },
          ]}
        />

        <ShopCatalog products={data.products} hideCategories />
      </div>
    </div>
  );
}
