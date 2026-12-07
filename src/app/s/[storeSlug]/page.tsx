import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { TenantStorefrontClient } from "@/components/storefront/tenant-storefront-client";
import { buttonClasses } from "@/components/ui/button";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { getActiveCategories } from "@/lib/services/categories";
import { queryActiveProducts } from "@/lib/services/products";
import { getStoreBySlug } from "@/lib/services/stores";
import { serializeStore } from "@/types/saas";

export const dynamic = "force-dynamic";

interface TenantStorefrontPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({
  params,
}: TenantStorefrontPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  if (!store) {
    return { title: "Store Not Found" };
  }
  return {
    title: `${store.name} — ${store.tagline}`,
    description: store.tagline,
  };
}

export default async function TenantStorefrontPage({
  params,
}: TenantStorefrontPageProps) {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);

  if (!store) {
    notFound();
  }

  if (store.status === "SUSPENDED") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8FB] px-4">
        <div className="max-w-md rounded-3xl border border-blush/65 bg-ivory p-8 text-center shadow-xs">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-aubergine">
            Store Temporarily Unavailable
          </h1>
          <p className="mt-2 text-sm text-charcoal/70">
            This storefront is currently paused by the platform administrator.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Visit URBAN THREADS Flagship
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [settings, categories, productRes] = await Promise.all([
    getStoreSettings(store.slug),
    getActiveCategories(store.slug),
    queryActiveProducts({ store: store.slug, page: 1, limit: 24 }),
  ]);

  return (
    <TenantStorefrontClient
      store={serializeStore(store)}
      settings={settings}
      categories={categories}
      products={productRes.products}
    />
  );
}
