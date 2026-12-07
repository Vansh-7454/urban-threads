import "server-only";
import { isMongoConfigured } from "@/config/env";
import {
  getCategoryBySlug,
  SPECIAL_COLLECTIONS,
  STORE_CATEGORIES,
} from "@/data/categories";
import {
  getProductBySlug,
  getProductsByCategory,
  getProductsByCollection,
  getRelatedProducts,
  MOCK_PRODUCTS,
} from "@/data/products";
import {
  getActiveCategories,
  getActiveCategoryBySlug,
} from "@/lib/services/categories";
import {
  getActiveProductBySlug,
  getRelatedActiveProducts,
  queryActiveProducts,
} from "@/lib/services/products";
import {
  toStorefrontProduct,
  type SerializedCategory,
} from "@/types/catalog";
import type {
  CollectionSlug,
  Product,
  ProductCategorySlug,
  StoreCategory,
} from "@/types/storefront";

export interface StorefrontFetchResult<T> {
  data: T;
  error: string | null;
  source: "mongodb" | "preview";
}

const VALID_CATEGORY_SLUGS = new Set<string>([
  "men",
  "women",
  "t-shirts",
  "polos",
  "shirts",
  "tops",
  "dresses",
  "jeans",
  "trousers",
  "hoodies",
  "jackets",
  "accessories",
]);

export function toStorefrontCategory(cat: SerializedCategory): StoreCategory {
  const shortTitle = cat.name.replace("'s Clothing", "");
  return {
    slug: (VALID_CATEGORY_SLUGS.has(cat.slug)
      ? cat.slug
      : "t-shirts") as ProductCategorySlug,
    name: cat.name,
    shortTitle,
    description: cat.description,
    image: cat.image,
    featured: true,
  };
}

function buildHomepageSections(allProducts: Product[]) {
  const bestsellers = allProducts
    .filter((p) => p.bestseller)
    .slice(0, 8);
  const bestsellerIds = new Set(bestsellers.map((p) => p.id));

  // Prioritize distinct New Arrivals not already in Bestsellers
  const newArrivalsPrimary = allProducts.filter(
    (p) => p.newArrival && !bestsellerIds.has(p.id),
  );
  const newArrivalsRest = allProducts.filter(
    (p) => p.newArrival && bestsellerIds.has(p.id),
  );
  const newArrivals = [...newArrivalsPrimary, ...newArrivalsRest].slice(0, 8);

  const newArrivalIds = new Set(newArrivals.map((p) => p.id));
  const trendingPrimary = allProducts.filter(
    (p) => p.trending && !newArrivalIds.has(p.id),
  );
  const trendingRest = allProducts.filter(
    (p) => p.trending && newArrivalIds.has(p.id),
  );
  const trendingProducts = [...trendingPrimary, ...trendingRest].slice(0, 8);

  const mensProducts = allProducts
    .filter((p) => p.department === "men")
    .slice(0, 8);

  const womensProducts = allProducts
    .filter((p) => p.department === "women")
    .slice(0, 8);

  return {
    allProducts,
    bestsellers,
    newArrivals,
    trendingProducts,
    mensProducts,
    womensProducts,
  };
}

export async function fetchHomepageCatalog(): Promise<
  StorefrontFetchResult<{
    categories: StoreCategory[];
    allProducts: Product[];
    bestsellers: Product[];
    newArrivals: Product[];
    trendingProducts: Product[];
    mensProducts: Product[];
    womensProducts: Product[];
  }>
> {
  if (!isMongoConfigured()) {
    return {
      data: {
        categories: STORE_CATEGORIES,
        ...buildHomepageSections(MOCK_PRODUCTS),
      },
      error: null,
      source: "preview",
    };
  }

  try {
    const [categories, productsRes] = await Promise.all([
      getActiveCategories(),
      queryActiveProducts({ limit: 48, sort: "featured" }),
    ]);

    const mappedProducts = productsRes.products.map(toStorefrontProduct);

    return {
      data: {
        categories:
          categories.length > 0
            ? categories.map(toStorefrontCategory)
            : STORE_CATEGORIES,
        ...buildHomepageSections(mappedProducts),
      },
      error: null,
      source: "mongodb",
    };
  } catch (error) {
    console.error("[Storefront] Failed to load homepage catalog:", error);
    return {
      data: {
        categories: [],
        allProducts: [],
        bestsellers: [],
        newArrivals: [],
        trendingProducts: [],
        mensProducts: [],
        womensProducts: [],
      },
      error: "Unable to load catalog right now. Please try again shortly.",
      source: "mongodb",
    };
  }
}

export async function fetchShopCatalog(): Promise<
  StorefrontFetchResult<Product[]>
> {
  if (!isMongoConfigured()) {
    return {
      data: MOCK_PRODUCTS,
      error: null,
      source: "preview",
    };
  }

  try {
    const res = await queryActiveProducts({ limit: 48, sort: "featured" });
    return {
      data: res.products.map(toStorefrontProduct),
      error: null,
      source: "mongodb",
    };
  } catch (error) {
    console.error("[Storefront] Failed to load shop catalog:", error);
    return {
      data: [],
      error: "Unable to load products right now. Please try again shortly.",
      source: "mongodb",
    };
  }
}

export async function fetchCategoryCatalog(
  slug: string,
  gender?: "men" | "women",
): Promise<
  StorefrontFetchResult<{
    category: SerializedCategory | null;
    products: Product[];
  }>
> {
  if (!isMongoConfigured()) {
    const localCat = getCategoryBySlug(slug);
    if (!localCat) {
      return {
        data: { category: null, products: [] },
        error: null,
        source: "preview",
      };
    }

    const now = new Date().toISOString();
    return {
      data: {
        category: {
          id: localCat.slug,
          name: localCat.name,
          slug: localCat.slug,
          description: localCat.description,
          image: localCat.image,
          parentId: null,
          isActive: true,
          displayOrder: 1,
          createdAt: now,
          updatedAt: now,
        },
        products: getProductsByCategory(localCat.slug, gender),
      },
      error: null,
      source: "preview",
    };
  }

  try {
    const categoryResult = await getActiveCategoryBySlug(slug);
    if (!categoryResult) {
      return {
        data: { category: null, products: [] },
        error: null,
        source: "mongodb",
      };
    }

    const productsRes = await queryActiveProducts({
      category: categoryResult.category.slug,
      gender,
      limit: 48,
      sort: "featured",
    });

    return {
      data: {
        category: categoryResult.category,
        products: productsRes.products.map(toStorefrontProduct),
      },
      error: null,
      source: "mongodb",
    };
  } catch (error) {
    console.error("[Storefront] Failed to load category catalog:", error);
    return {
      data: { category: null, products: [] },
      error: "Unable to load this category right now. Please try again shortly.",
      source: "mongodb",
    };
  }
}

export async function fetchCollectionCatalog(slug: string): Promise<
  StorefrontFetchResult<{
    meta: { name: string; tagline: string; description: string } | null;
    products: Product[];
  }>
> {
  const normalized = slug.toLowerCase().trim() as CollectionSlug;
  const meta = SPECIAL_COLLECTIONS[normalized] ?? null;

  if (!meta) {
    return {
      data: { meta: null, products: [] },
      error: null,
      source: isMongoConfigured() ? "mongodb" : "preview",
    };
  }

  if (!isMongoConfigured()) {
    return {
      data: {
        meta,
        products: getProductsByCollection(normalized),
      },
      error: null,
      source: "preview",
    };
  }

  try {
    const res = await queryActiveProducts({
      limit: 48,
      sort:
        normalized === "new-arrivals"
          ? "newest"
          : normalized === "bestsellers"
            ? "popular"
            : "featured",
      newArrival: normalized === "new-arrivals" ? "true" : undefined,
      featured: normalized === "bestsellers" ? "true" : undefined,
    });

    const mapped = res.products.map(toStorefrontProduct);
    const filtered =
      normalized === "new-arrivals" ||
      normalized === "bestsellers" ||
      normalized === "trending"
        ? mapped
        : mapped.filter(
            (p) =>
              p.collections.includes(normalized) ||
              p.tags.includes(normalized),
          );

    return {
      data: {
        meta,
        products: filtered,
      },
      error: null,
      source: "mongodb",
    };
  } catch (error) {
    console.error("[Storefront] Failed to load collection:", error);
    return {
      data: { meta, products: [] },
      error: "Unable to load this collection right now. Please try again.",
      source: "mongodb",
    };
  }
}

export async function fetchProductDetail(slug: string): Promise<
  StorefrontFetchResult<{
    product: Product | null;
    categoryName: string | null;
    categorySlug: string | null;
    relatedProducts: Product[];
  }>
> {
  if (!isMongoConfigured()) {
    const localProduct = getProductBySlug(slug);
    if (!localProduct) {
      return {
        data: {
          product: null,
          categoryName: null,
          categorySlug: null,
          relatedProducts: [],
        },
        error: null,
        source: "preview",
      };
    }

    const localCat = getCategoryBySlug(localProduct.category);
    return {
      data: {
        product: localProduct,
        categoryName: localCat?.name ?? null,
        categorySlug: localCat?.slug ?? localProduct.category,
        relatedProducts: getRelatedProducts(localProduct, 4),
      },
      error: null,
      source: "preview",
    };
  }

  try {
    const serialized = await getActiveProductBySlug(slug);
    if (!serialized) {
      return {
        data: {
          product: null,
          categoryName: null,
          categorySlug: null,
          relatedProducts: [],
        },
        error: null,
        source: "mongodb",
      };
    }

    const [related, categoryInfo] = await Promise.all([
      getRelatedActiveProducts(serialized, 4),
      getActiveCategoryBySlug(serialized.categorySlug),
    ]);

    return {
      data: {
        product: toStorefrontProduct(serialized),
        categoryName: categoryInfo?.category.name ?? null,
        categorySlug: categoryInfo?.category.slug ?? serialized.categorySlug,
        relatedProducts: related.map(toStorefrontProduct),
      },
      error: null,
      source: "mongodb",
    };
  } catch (error) {
    console.error("[Storefront] Failed to load product detail:", error);
    return {
      data: {
        product: null,
        categoryName: null,
        categorySlug: null,
        relatedProducts: [],
      },
      error: "Unable to load product details right now. Please try again.",
      source: "mongodb",
    };
  }
}
