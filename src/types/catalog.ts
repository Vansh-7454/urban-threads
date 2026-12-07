import type { ObjectId } from "mongodb";
import type {
  CollectionSlug,
  ColorFamilySlug,
  Product,
  ProductCategorySlug,
  ProductColor,
} from "@/types/storefront";

export interface ProductImageRecord {
  url: string;
  alt: string;
  key?: string;
  isPrimary?: boolean;
}

export interface ProductVariantRecord {
  sku: string;
  size: string;
  color: string;
  stock: number;
}

export interface ProductDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  sku: string;
  categoryId: ObjectId;
  categorySlug: string;
  price: number;
  compareAtPrice: number | null;
  images: ProductImageRecord[];
  thumbnail: string;
  sizes: string[];
  colors: ProductColor[];
  material: string;
  brand: string;
  tags: string[];
  fit?: string;
  care?: string[];
  details?: string[];
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  stock: number;
  variants?: ProductVariantRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDocument {
  _id: ObjectId;
  storeId?: ObjectId | null;
  name: string;
  slug: string;
  description: string;
  image: string;
  parentId: ObjectId | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  parentId: string | null;
  isActive: boolean;
  displayOrder: number;
  children?: SerializedCategory[];
  createdAt: string;
  updatedAt: string;
}

export interface SerializedProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  sku: string;
  categoryId: string;
  categorySlug: string;
  price: number;
  compareAtPrice: number | null;
  images: ProductImageRecord[];
  thumbnail: string;
  sizes: string[];
  colors: ProductColor[];
  material: string;
  brand: string;
  tags: string[];
  fit: string;
  care: string[];
  details: string[];
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  stock: number;
  variants?: ProductVariantRecord[];
  createdAt: string;
  updatedAt: string;
}

export function serializeCategory(doc: CategoryDocument): SerializedCategory {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    image: doc.image,
    parentId: doc.parentId ? doc.parentId.toHexString() : null,
    isActive: doc.isActive,
    displayOrder: doc.displayOrder,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeProduct(doc: ProductDocument): SerializedProduct {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    shortDescription: doc.shortDescription,
    sku: doc.sku,
    categoryId: doc.categoryId.toHexString(),
    categorySlug: doc.categorySlug,
    price: doc.price,
    compareAtPrice: doc.compareAtPrice ?? null,
    images: doc.images,
    thumbnail: doc.thumbnail,
    sizes: doc.sizes,
    colors: doc.colors,
    material: doc.material,
    brand: doc.brand,
    tags: doc.tags,
    fit: doc.fit ?? "Modern tailored relaxed fit",
    care: doc.care ?? ["Machine wash cold with similar colours", "Dry in shade"],
    details: doc.details ?? ["Responsibly crafted in India"],
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    isFeatured: doc.isFeatured,
    isNewArrival: doc.isNewArrival,
    isActive: doc.isActive,
    stock: doc.stock,
    variants: doc.variants,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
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

function toCategorySlug(slug: string): ProductCategorySlug {
  return (
    VALID_CATEGORY_SLUGS.has(slug) ? slug : "t-shirts"
  ) as ProductCategorySlug;
}

function inferColorFamilies(colors: ProductColor[]): ColorFamilySlug[] {
  const set = new Set<ColorFamilySlug>();
  for (const c of colors) {
    if (c.family) {
      set.add(c.family);
      continue;
    }
    const n = c.name.toLowerCase();
    if (n.includes("ivory") || n.includes("white") || n.includes("ecru") || n.includes("oatmeal")) {
      set.add("whites-neutrals");
    } else if (n.includes("blue") || n.includes("indigo") || n.includes("navy") || n.includes("sky") || n.includes("slate")) {
      set.add("blues");
    } else if (n.includes("olive") || n.includes("sage") || n.includes("green")) {
      set.add("greens");
    } else if (n.includes("burgundy") || n.includes("wine") || n.includes("red") || n.includes("cherry")) {
      set.add("reds-burgundy");
    } else if (n.includes("sand") || n.includes("stone") || n.includes("terracotta") || n.includes("rust") || n.includes("tan")) {
      set.add("earth-tones");
    } else {
      set.add("black-grey");
    }
  }
  return Array.from(set);
}

const VALID_COLLECTIONS = new Set<string>([
  "new-arrivals",
  "bestsellers",
  "trending",
  "everyday-essentials",
  "workwear",
  "weekend-collection",
  "streetwear",
  "casual-comfort",
  "travel-collection",
]);

/**
 * Adapts a serialized MongoDB product into the storefront Product interface.
 */
export function toStorefrontProduct(product: SerializedProduct): Product {
  const department: Product["department"] = product.tags.includes("women")
    ? product.tags.includes("men")
      ? "unisex"
      : "women"
    : product.tags.includes("men")
      ? "men"
      : "unisex";

  const collections = product.tags.filter((t) =>
    VALID_COLLECTIONS.has(t),
  ) as CollectionSlug[];

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    subtitle: product.shortDescription,
    description: product.description,
    price: product.price,
    originalPrice:
      product.compareAtPrice && product.compareAtPrice > product.price
        ? product.compareAtPrice
        : undefined,
    category: toCategorySlug(product.categorySlug),
    department,
    tags: product.tags,
    collections:
      collections.length > 0 ? collections : ["everyday-essentials"],
    colorFamilies: inferColorFamilies(product.colors),
    sizes: product.sizes,
    colors: product.colors,
    images:
      product.images.length > 0
        ? product.images.map((img) => ({ url: img.url, alt: img.alt }))
        : [{ url: product.thumbnail, alt: product.name }],
    rating: product.rating,
    reviewCount: product.reviewCount,
    featured: product.isFeatured,
    bestseller: product.reviewCount >= 70 || product.isFeatured,
    trending: product.rating >= 4.8,
    newArrival: product.isNewArrival,
    stock: product.stock,
    variants: product.variants,
    fabric: product.material,
    fit: product.fit,
    care: product.care,
    details: product.details,
    sku: product.sku,
  };
}
