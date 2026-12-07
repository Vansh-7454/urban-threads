import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { fetchCollectionCatalog } from "@/lib/services/storefront";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/empty-state";
import { ShopCatalog } from "@/components/products/shop-catalog";

export const dynamic = "force-dynamic";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await fetchCollectionCatalog(slug);
  if (!data.meta) return { title: "Collection" };

  return {
    title: data.meta.name,
    description: data.meta.description,
    alternates: {
      canonical: `/collections/${slug}`,
    },
    openGraph: {
      title: `${data.meta.name} | URBAN THREADS`,
      description: data.meta.description,
      type: "website",
    },
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const { data, error } = await fetchCollectionCatalog(slug);

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: "Shop", href: "/shop" }]} />
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-plum" />}
          title="Unable to load collection"
          description={error}
          actionLabel="Back to Shop"
          actionHref="/shop"
        />
      </div>
    );
  }

  if (!data.meta) {
    notFound();
  }

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-[#FFD52E]/25 blur-2xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <span className="inline-block rounded-full bg-[#EF3D45] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.16em] text-white uppercase shadow-xs">
            {data.meta.tagline}
          </span>
          <h1 className="mt-2.5 font-serif text-4xl font-bold text-white sm:text-5xl">
            {data.meta.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#E8F5FC]">
            {data.meta.description}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: "Shop", href: "/shop" },
            { label: data.meta.name },
          ]}
        />
        <ShopCatalog products={data.products} />
      </div>
    </div>
  );
}
