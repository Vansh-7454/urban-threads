export const SITE_CONFIG = {
  name: "URBAN THREADS",
  tagline: "Style Beyond Ordinary.",
  description:
    "Contemporary Indian fashion & clothing — bold colour, natural textiles, and editorial everyday silhouettes.",
  locale: "en-IN",
  currency: {
    code: "INR",
    symbol: "₹",
  },
  payment: {
    codEnabled: true,
    onlinePaymentsEnabled: false,
  },
  shipping: {
    freeShippingThresholdInr: 1999,
    standardShippingFeeInr: 149,
  },
  categories: [
    { name: "Men's Clothing", slug: "men" },
    { name: "Women's Clothing", slug: "women" },
    { name: "T-shirts", slug: "t-shirts" },
    { name: "Shirts", slug: "shirts" },
    { name: "Hoodies", slug: "hoodies" },
    { name: "Jeans", slug: "jeans" },
    { name: "Jackets", slug: "jackets" },
    { name: "Accessories", slug: "accessories" },
  ],
} as const;

export type ProductCategoryConfig = (typeof SITE_CONFIG.categories)[number];
