import type {
  CollectionSlug,
  ColorFamilyOption,
  LifestyleCollection,
  ProductCategorySlug,
  StoreCategory,
} from "@/types/storefront";

export const STORE_CATEGORIES: StoreCategory[] = [
  {
    slug: "men",
    aliases: ["mens-clothing"],
    name: "Men's Clothing",
    shortTitle: "Men",
    description:
      "Breathable cottons, pique polos, pure linen shirts, cargos, and raw selvedge denim.",
    image: "/images/categories/cat-men.jpg",
    featured: true,
  },
  {
    slug: "women",
    aliases: ["womens-clothing"],
    name: "Women's Clothing",
    shortTitle: "Women",
    description:
      "Tailored tops, linen midi dresses, co-ord sets, wide-leg jeans, and effortless layers.",
    image: "/images/categories/cat-women.jpg",
    featured: true,
  },
  {
    slug: "t-shirts",
    name: "T-shirts",
    shortTitle: "T-shirts",
    description:
      "Heavyweight Supima, organic combed cotton, and oversized drop-shoulder tees.",
    image: "/images/products/supima-tee-ivory.jpg",
    featured: true,
  },
  {
    slug: "polos",
    name: "Polos",
    shortTitle: "Polos",
    description:
      "Breathable combed-cotton pique knit polos tailored for smart-casual Indian days.",
    image: "/images/products/men-polo-navy.jpg",
    featured: true,
  },
  {
    slug: "shirts",
    name: "Shirts",
    shortTitle: "Shirts",
    description:
      "Pure European-flax linen, washed Oxford, and crisp striped poplin shirts.",
    image: "/images/categories/cat-shirts.jpg",
    featured: true,
  },
  {
    slug: "tops",
    name: "Women's Tops",
    shortTitle: "Tops",
    description:
      "Fine-ribbed organic cotton knits and relaxed linen co-ord tops.",
    image: "/images/products/women-ribbed-top-ivory.jpg",
    featured: true,
  },
  {
    slug: "dresses",
    name: "Women's Dresses",
    shortTitle: "Dresses",
    description:
      "Effortless A-line midi dresses and breathable linen-blend daywear.",
    image: "/images/products/women-midi-dress-burgundy.jpg",
    featured: true,
  },
  {
    slug: "jeans",
    name: "Jeans",
    shortTitle: "Jeans",
    description:
      "Shuttle-loom raw indigo selvedge and natural unbleached ecru wide-leg denim.",
    image: "/images/products/selvedge-jeans-indigo.jpg",
    featured: true,
  },
  {
    slug: "trousers",
    name: "Trousers & Cargos",
    shortTitle: "Trousers",
    description:
      "Tailored navy straight-leg trousers, utility cargos, and crisp cotton twill shorts.",
    image: "/images/products/men-cargo-trousers-olive.jpg",
    featured: true,
  },
  {
    slug: "hoodies",
    name: "Hoodies & Sweatshirts",
    shortTitle: "Hoodies",
    description:
      "380 GSM brushed cotton fleece hoodies and breathable French terry sweatshirts.",
    image: "/images/products/terracotta-hoodie.jpg",
    featured: true,
  },
  {
    slug: "jackets",
    name: "Jackets & Overshirts",
    shortTitle: "Jackets",
    description:
      "Matte bombers, organic twill overshirts, and tailored cropped jackets.",
    image: "/images/products/men-bomber-jacket-navy.jpg",
    featured: true,
  },
  {
    slug: "accessories",
    name: "Accessories",
    shortTitle: "Accessories",
    description:
      "Heavyweight organic canvas totes and handcrafted Kanpur full-grain leather belts.",
    image: "/images/products/canvas-tote-sand.jpg",
    featured: true,
  },
];

export const COLOR_FAMILIES: ColorFamilyOption[] = [
  {
    slug: "whites-neutrals",
    name: "Whites & Neutrals",
    hex: "#F3EFE8",
    ringHex: "#D6CFC3",
    description: "Warm ivory, natural ecru, and oatmeal tones",
  },
  {
    slug: "blues",
    name: "Blues & Indigo",
    hex: "#1E3356",
    ringHex: "#1E3356",
    description: "Deep navy, raw selvedge indigo, and sky Oxford",
  },
  {
    slug: "greens",
    name: "Greens & Olive",
    hex: "#4B5B44",
    ringHex: "#4B5B44",
    description: "Sage linen, utility olive, and moss tones",
  },
  {
    slug: "reds-burgundy",
    name: "Reds & Burgundy",
    hex: "#7A2434",
    ringHex: "#7A2434",
    description: "Rich wine burgundy and deep berry shades",
  },
  {
    slug: "earth-tones",
    name: "Earth & Terracotta",
    hex: "#B95A3B",
    ringHex: "#B95A3B",
    description: "Muted terracotta, warm sand, and stone khaki",
  },
  {
    slug: "black-grey",
    name: "Black & Charcoal",
    hex: "#232326",
    ringHex: "#232326",
    description: "Washed charcoal, matte black, and slate",
  },
];

export const LIFESTYLE_COLLECTIONS: LifestyleCollection[] = [
  {
    slug: "everyday-essentials",
    name: "Everyday Essentials",
    tagline: "Daily Uniform",
    description: "Heavyweight tees, ribbed tops, and dependable basics built for repeat wear.",
    image: "/images/products/supima-tee-ivory.jpg",
    accentClass: "bg-navy text-white",
  },
  {
    slug: "workwear",
    name: "Workwear",
    tagline: "Smart Tailored",
    description: "Crisp Oxford & striped shirts, pleated navy trousers, and breathable linen.",
    image: "/images/products/women-tailored-trousers-navy.jpg",
    accentClass: "bg-charcoal text-white",
  },
  {
    slug: "weekend-collection",
    name: "Weekend Collection",
    tagline: "Off-Duty Ease",
    description: "Linen co-ords, midi dresses, pique polos, and tailored twill shorts.",
    image: "/images/products/women-coord-set-olive.jpg",
    accentClass: "bg-olive text-white",
  },
  {
    slug: "streetwear",
    name: "Streetwear",
    tagline: "Urban Silhouette",
    description: "Oversized washed tees, utility cargos, matte bombers, and raw denim.",
    image: "/images/products/men-graphic-tee-charcoal.jpg",
    accentClass: "bg-terracotta text-white",
  },
  {
    slug: "casual-comfort",
    name: "Casual Comfort",
    tagline: "Soft Layers",
    description: "380 GSM brushed hoodies, terracotta sweatshirts, and French terry pullovers.",
    image: "/images/products/women-sweatshirt-terracotta.jpg",
    accentClass: "bg-burgundy text-white",
  },
  {
    slug: "travel-collection",
    name: "Travel Collection",
    tagline: "Pack & Move",
    description: "Wrinkle-forgiving linen overshirts, carryall totes, and versatile layers.",
    image: "/images/products/canvas-tote-sand.jpg",
    accentClass: "bg-slate text-white",
  },
];

export const SPECIAL_COLLECTIONS: Record<
  CollectionSlug,
  { name: string; tagline: string; description: string }
> = {
  "new-arrivals": {
    name: "New Arrivals",
    tagline: "Just Dropped",
    description: "Fresh seasonal releases across menswear, womenswear, and accessories.",
  },
  bestsellers: {
    name: "Bestsellers",
    tagline: "Most Loved",
    description: "Our highest-rated and most-reordered everyday silhouettes.",
  },
  trending: {
    name: "Trending Now",
    tagline: "In Demand",
    description: "Standout colours, linen staples, and streetwear favourites right now.",
  },
  "everyday-essentials": {
    name: "Everyday Essentials",
    tagline: "Daily Uniform",
    description: "Heavyweight cotton tees, ribbed tops, and reliable wardrobe anchors.",
  },
  workwear: {
    name: "Workwear",
    tagline: "Smart Tailored",
    description: "Polished shirts, straight-leg trousers, and breathable desk-to-dinner pieces.",
  },
  "weekend-collection": {
    name: "Weekend Collection",
    tagline: "Off-Duty Ease",
    description: "Relaxed linen co-ords, midi dresses, polos, and twill shorts.",
  },
  streetwear: {
    name: "Streetwear",
    tagline: "Urban Silhouette",
    description: "Oversized tees, tapered cargo trousers, bombers, and selvedge denim.",
  },
  "casual-comfort": {
    name: "Casual Comfort",
    tagline: "Soft Layers",
    description: "Brushed cotton hoodies, French terry pullovers, and relaxed sweatshirts.",
  },
  "travel-collection": {
    name: "Travel Collection",
    tagline: "Pack & Move",
    description: "Lightweight overshirts, canvas carryalls, and effortless all-day layers.",
  },
};

export function getCategoryBySlug(slug: string): StoreCategory | undefined {
  const normalized = slug.toLowerCase().trim();
  return STORE_CATEGORIES.find(
    (cat) => cat.slug === normalized || cat.aliases?.includes(normalized),
  );
}

export function normalizeCategorySlug(
  slug: string,
): ProductCategorySlug | undefined {
  return getCategoryBySlug(slug)?.slug;
}
