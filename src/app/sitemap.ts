import type { MetadataRoute } from "next";
import { getAppUrl, isMongoConfigured } from "@/config/env";
import { SPECIAL_COLLECTIONS, STORE_CATEGORIES } from "@/data/categories";
import { MOCK_PRODUCTS } from "@/data/products";
import { getActiveCategories } from "@/lib/services/categories";
import { queryActiveProducts } from "@/lib/services/products";

export const dynamic = "force-dynamic";

export default async function Sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl().replace(/\/+$/, "");
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/search`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.5,
    },
    ...Object.keys(SPECIAL_COLLECTIONS).map((slug) => ({
      url: `${baseUrl}/collections/${slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];

  let categorySlugs: string[] = STORE_CATEGORIES.map((c) => c.slug);
  let productEntries: Array<{ slug: string; updatedAt: Date }> =
    MOCK_PRODUCTS.map((p) => ({ slug: p.slug, updatedAt: now }));

  if (isMongoConfigured()) {
    try {
      const [categories, productsRes] = await Promise.all([
        getActiveCategories(),
        queryActiveProducts({ limit: 48, page: 1, sort: "newest" }),
      ]);
      if (categories.length > 0) {
        categorySlugs = categories.map((c) => c.slug);
      }
      if (productsRes.products.length > 0) {
        productEntries = productsRes.products.map((p) => ({
          slug: p.slug,
          updatedAt: new Date(p.updatedAt),
        }));
      }
    } catch {
      // Fall back gracefully if MongoDB is temporarily unreachable
    }
  }

  const categoryEntries: MetadataRoute.Sitemap = categorySlugs.map((slug) => ({
    url: `${baseUrl}/category/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const productMapEntries: MetadataRoute.Sitemap = productEntries.map(
    (item) => ({
      url: `${baseUrl}/product/${item.slug}`,
      lastModified: item.updatedAt,
      changeFrequency: "weekly",
      priority: 0.75,
    }),
  );

  return [...staticEntries, ...categoryEntries, ...productMapEntries];
}
