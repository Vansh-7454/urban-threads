export type ProductCategorySlug =
  | "men"
  | "women"
  | "t-shirts"
  | "polos"
  | "shirts"
  | "tops"
  | "dresses"
  | "jeans"
  | "trousers"
  | "hoodies"
  | "jackets"
  | "accessories";

export type ColorFamilySlug =
  | "whites-neutrals"
  | "blues"
  | "greens"
  | "reds-burgundy"
  | "earth-tones"
  | "black-grey";

export type CollectionSlug =
  | "new-arrivals"
  | "bestsellers"
  | "trending"
  | "everyday-essentials"
  | "workwear"
  | "weekend-collection"
  | "streetwear"
  | "casual-comfort"
  | "travel-collection";

export interface ProductColor {
  name: string;
  hex: string;
  family?: ColorFamilySlug;
  image?: string;
}

export interface ProductImage {
  url: string;
  alt: string;
}

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: ProductCategorySlug;
  department: "men" | "women" | "unisex";
  tags: string[];
  collections: CollectionSlug[];
  colorFamilies: ColorFamilySlug[];
  sizes: string[];
  colors: ProductColor[];
  images: ProductImage[];
  rating: number;
  reviewCount: number;
  featured: boolean;
  bestseller: boolean;
  trending: boolean;
  newArrival: boolean;
  stock: number;
  variants?: ProductVariant[];
  fabric: string;
  fit: string;
  care: string[];
  details: string[];
  sku: string;
}

export interface StoreCategory {
  slug: ProductCategorySlug;
  aliases?: string[];
  name: string;
  shortTitle: string;
  description: string;
  image: string;
  featured: boolean;
}

export interface LifestyleCollection {
  slug: CollectionSlug;
  name: string;
  tagline: string;
  description: string;
  image: string;
  accentClass: string;
}

export interface ColorFamilyOption {
  slug: ColorFamilySlug;
  name: string;
  hex: string;
  ringHex: string;
  description: string;
}

export interface CartItem {
  key: string; // itemId on server cart or `${productId}__${size}__${color}` on guest cart
  itemId?: string;
  variantId?: string;
  productId: string;
  slug: string;
  name: string;
  price: number;
  originalPrice?: number;
  lineSubtotal?: number;
  image: string;
  size: string;
  color: string;
  colorHex: string;
  quantity: number;
  maxStock: number;
  addedAt?: string;
}

export type SortOption =
  | "featured"
  | "newest"
  | "bestselling"
  | "price-asc"
  | "price-desc"
  | "rating";

export interface ShopFilterState {
  categories: ProductCategorySlug[];
  gender: "all" | "men" | "women";
  sizes: string[];
  colors: string[];
  colorFamily: ColorFamilySlug | "all";
  priceRange: "all" | "under-1500" | "1500-3000" | "3000-5000" | "above-5000";
  inStockOnly: boolean;
  sort: SortOption;
}

export interface MockAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface MockOrder {
  id: string;
  orderNumber: string;
  date: string;
  status: "Delivered" | "In Transit" | "Processing";
  paymentMethod: "Cash on Delivery";
  total: number;
  items: Array<{
    name: string;
    slug: string;
    size: string;
    color: string;
    quantity: number;
    price: number;
    image: string;
  }>;
}
