import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { fetchProductDetail } from "@/lib/services/storefront";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductDetailClient } from "@/components/products/product-detail-client";
import { ProductReviewsSection } from "@/components/products/product-reviews-section";
import { ProductGrid } from "@/components/products/product-grid";
import { RecentlyViewed } from "@/components/products/recently-viewed";

export const revalidate = 60;

const getCachedProductDetail = cache(async (slug: string) =>
  fetchProductDetail(slug),
);

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getCachedProductDetail(slug);

  if (!data.product) {
    return { title: "Product" };
  }

  const primaryImage = data.product.images[0]?.url;

  return {
    title: data.product.name,
    description: data.product.subtitle,
    alternates: {
      canonical: `/product/${data.product.slug}`,
    },
    openGraph: {
      title: `${data.product.name} | URBAN THREADS`,
      description: data.product.subtitle,
      type: "website",
      ...(primaryImage
        ? {
            images: [
              {
                url: primaryImage,
                alt: data.product.name,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: data.product.name,
      description: data.product.subtitle,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const { data, error } = await getCachedProductDetail(slug);

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ label: "Shop", href: "/shop" }]} />
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-accent" />}
          title="Unable to load product"
          description={error}
          actionLabel="Back to Shop"
          actionHref="/shop"
        />
      </div>
    );
  }

  if (!data.product) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Breadcrumbs
        items={[
          { label: "Shop", href: "/shop" },
          ...(data.categoryName && data.categorySlug
            ? [
                {
                  label: data.categoryName,
                  href: `/category/${data.categorySlug}`,
                },
              ]
            : []),
          { label: data.product.name },
        ]}
      />

      <ProductDetailClient product={data.product} />

      <ProductReviewsSection
        productId={data.product.id}
        productSlug={data.product.slug}
      />

      {/* Related Products */}
      {data.relatedProducts.length > 0 ? (
        <section className="mt-20 border-t border-border pt-14">
          <p className="text-[11px] font-medium tracking-[0.2em] text-accent uppercase">
            Complete the Look
          </p>
          <h2 className="mt-2 font-serif text-3xl font-medium text-primary">
            You May Also Like
          </h2>
          <ProductGrid products={data.relatedProducts} className="mt-8" />
        </section>
      ) : null}

      <RecentlyViewed currentProduct={data.product} />
    </div>
  );
}
