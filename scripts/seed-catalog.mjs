import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

/**
 * Loads key=value pairs from .env.local (or .env) without extra dependencies.
 */
function loadEnvFile() {
  const candidates = [".env.local", ".env"];
  for (const filename of candidates) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIndex = line.indexOf("=");
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
    break;
  }
}

const SEED_CATEGORIES = [
  {
    name: "Men's Clothing",
    slug: "men",
    description:
      "Breathable cottons, pique polos, pure linen shirts, cargos, and raw selvedge denim.",
    image: "/images/categories/cat-men.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 1,
  },
  {
    name: "Women's Clothing",
    slug: "women",
    description:
      "Tailored tops, linen midi dresses, co-ord sets, wide-leg jeans, and effortless layers.",
    image: "/images/categories/cat-women.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 2,
  },
  {
    name: "T-shirts",
    slug: "t-shirts",
    description:
      "Heavyweight Supima, organic combed cotton, and oversized drop-shoulder tees.",
    image: "/images/products/supima-tee-ivory.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 3,
  },
  {
    name: "Polos",
    slug: "polos",
    description:
      "Breathable combed-cotton pique knit polos tailored for smart-casual Indian days.",
    image: "/images/products/men-polo-navy.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 4,
  },
  {
    name: "Shirts",
    slug: "shirts",
    description:
      "Pure European-flax linen, washed Oxford, and crisp tailored shirts.",
    image: "/images/categories/cat-shirts.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 5,
  },
  {
    name: "Women's Tops",
    slug: "tops",
    description:
      "Fine-ribbed organic cotton knits and relaxed linen co-ord tops.",
    image: "/images/products/women-ribbed-top-ivory.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 6,
  },
  {
    name: "Women's Dresses",
    slug: "dresses",
    description:
      "Effortless A-line midi dresses and breathable linen-blend daywear.",
    image: "/images/products/women-midi-dress-burgundy.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 7,
  },
  {
    name: "Jeans",
    slug: "jeans",
    description:
      "Shuttle-loom raw indigo selvedge and natural unbleached ecru wide-leg denim.",
    image: "/images/products/selvedge-jeans-indigo.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 8,
  },
  {
    name: "Trousers & Cargos",
    slug: "trousers",
    description:
      "Tailored navy straight-leg trousers, utility cargos, and crisp cotton twill shorts.",
    image: "/images/products/men-cargo-trousers-olive.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 9,
  },
  {
    name: "Hoodies & Sweatshirts",
    slug: "hoodies",
    description:
      "380 GSM brushed cotton fleece hoodies and breathable French terry sweatshirts.",
    image: "/images/products/terracotta-hoodie.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 10,
  },
  {
    name: "Jackets & Overshirts",
    slug: "jackets",
    description:
      "Matte bombers, organic twill overshirts, and tailored cropped jackets.",
    image: "/images/products/men-bomber-jacket-navy.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 11,
  },
  {
    name: "Accessories",
    slug: "accessories",
    description:
      "Heavyweight organic canvas totes and handcrafted Kanpur full-grain leather belts.",
    image: "/images/products/canvas-tote-sand.jpg",
    parentId: null,
    isActive: true,
    displayOrder: 12,
  },
];

const SEED_PRODUCTS = [
  {
    name: "Kora Heavyweight Supima Tee",
    slug: "kora-heavyweight-supima-tee",
    shortDescription: "240 GSM Combed Supima Cotton · Relaxed Fit",
    description:
      "Cut from long-staple 240 GSM Supima cotton knit in Tiruppur, the Kora Tee holds a clean architectural drape without clinging.",
    sku: "UT-MT-001",
    categorySlug: "t-shirts",
    price: 1299,
    compareAtPrice: 1699,
    images: [
      { url: "/images/products/supima-tee-ivory.jpg", alt: "Kora Heavyweight Supima Tee worn on model", isPrimary: true },
      { url: "/images/products/flat-supima-tee-ivory.jpg", alt: "Kora Heavyweight Supima Tee unworn flat-lay" },
    ],
    thumbnail: "/images/products/supima-tee-ivory.jpg",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Warm Ivory", hex: "#F3EFE6" },
      { name: "Charcoal", hex: "#242424" },
      { name: "Sand", hex: "#D8C9B5" },
    ],
    material: "100% Long-Staple Supima Cotton (240 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "t-shirts", "everyday-essentials", "travel-collection"],
    rating: 4.8,
    reviewCount: 142,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 28,
  },
  {
    name: "Alibaug Pure Linen Shirt",
    slug: "alibaug-pure-linen-shirt",
    shortDescription: "100% European Flax Linen · Tailored Relaxed",
    description:
      "Woven from breathable 160 GSM pure flax linen with genuine mother-of-pearl buttons.",
    sku: "UT-MS-002",
    categorySlug: "shirts",
    price: 2899,
    compareAtPrice: 3499,
    images: [
      { url: "/images/products/linen-shirt-sand.jpg", alt: "Alibaug Pure Linen Shirt worn on model", isPrimary: true },
      { url: "/images/products/flat-linen-shirt-sand.jpg", alt: "Alibaug Pure Linen Shirt unworn on wooden hanger" },
    ],
    thumbnail: "/images/products/linen-shirt-sand.jpg",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Sand", hex: "#D8C9B5" },
      { name: "Warm Ivory", hex: "#F3EFE6" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "100% Pure European Flax Linen (160 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "shirts", "workwear", "weekend-collection", "travel-collection"],
    rating: 4.9,
    reviewCount: 98,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 16,
  },
  {
    name: "Deccan Heavyweight Fleece Hoodie",
    slug: "deccan-heavyweight-fleece-hoodie",
    shortDescription: "380 GSM Brushed Cotton Fleece · Boxy Fit",
    description:
      "Structured pullover hoodie in muted terracotta from 380 GSM brushed cotton fleece.",
    sku: "UT-MH-003",
    categorySlug: "hoodies",
    price: 3199,
    compareAtPrice: 3899,
    images: [
      { url: "/images/products/terracotta-hoodie.jpg", alt: "Deccan Heavyweight Fleece Hoodie worn on model", isPrimary: true },
      { url: "/images/products/flat-terracotta-hoodie.jpg", alt: "Deccan Heavyweight Fleece Hoodie unworn flat-lay" },
    ],
    thumbnail: "/images/products/terracotta-hoodie.jpg",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Terracotta", hex: "#B95A3B" },
      { name: "Charcoal", hex: "#242424" },
      { name: "Oatmeal", hex: "#DFD5C6" },
    ],
    material: "100% Combed Cotton Loopback Fleece (380 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "hoodies", "casual-comfort", "streetwear"],
    rating: 4.8,
    reviewCount: 76,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 19,
  },
  {
    name: "Bandra Twill Utility Overshirt",
    slug: "bandra-twill-utility-overshirt",
    shortDescription: "310 GSM Organic Cotton Twill · Layering Piece",
    description:
      "Cut from supple 310 GSM organic cotton twill for year-round layering over tees.",
    sku: "UT-MJ-004",
    categorySlug: "jackets",
    price: 3699,
    compareAtPrice: 4499,
    images: [
      { url: "/images/products/sage-linen-overshirt.jpg", alt: "Bandra Twill Utility Overshirt worn on model", isPrimary: true },
      { url: "/images/products/flat-sage-overshirt.jpg", alt: "Bandra Twill Utility Overshirt unworn on wooden hanger" },
      { url: "/images/products/charcoal-overshirt-jacket.jpg", alt: "Bandra Twill Utility Overshirt in Charcoal" },
    ],
    thumbnail: "/images/products/sage-linen-overshirt.jpg",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Sage Olive", hex: "#4B5B44" },
      { name: "Charcoal", hex: "#242424" },
      { name: "Terracotta", hex: "#B95A3B" },
    ],
    material: "100% Organic Cotton Cavalry Twill (310 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "jackets", "streetwear", "travel-collection"],
    rating: 4.9,
    reviewCount: 64,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 12,
  },
  {
    name: "Zoya Relaxed Linen Shirt",
    slug: "zoya-relaxed-linen-shirt",
    shortDescription: "100% Breathable Flax Linen · Fluid Drape",
    description:
      "Effortless warm-ivory linen shirt tailored with a softly dropped shoulder and concealed placket.",
    sku: "UT-WS-005",
    categorySlug: "shirts",
    price: 2699,
    compareAtPrice: 3199,
    images: [
      { url: "/images/products/women-linen-shirt-ivory.jpg", alt: "Zoya Relaxed Linen Shirt worn on model", isPrimary: true },
      { url: "/images/products/flat-women-linen-ivory.jpg", alt: "Zoya Relaxed Linen Shirt unworn on wooden hanger" },
    ],
    thumbnail: "/images/products/women-linen-shirt-ivory.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Warm Ivory", hex: "#F3EFE6" },
      { name: "Sand", hex: "#D8C9B5" },
      { name: "Terracotta", hex: "#B95A3B" },
    ],
    material: "100% Pure Flax Linen (155 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "shirts", "workwear", "everyday-essentials"],
    rating: 4.9,
    reviewCount: 118,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 22,
  },
  {
    name: "Meera Boxy Organic Cotton Tee",
    slug: "meera-boxy-organic-cotton-tee",
    shortDescription: "220 GSM Organic Combed Cotton · Cropped Boxy",
    description:
      "Clean boxy silhouette knitted in breathable 220 GSM GOTS-certified organic cotton.",
    sku: "UT-WT-006",
    categorySlug: "t-shirts",
    price: 1199,
    compareAtPrice: null,
    images: [
      { url: "/images/products/women-cotton-tee-espresso.jpg", alt: "Meera Boxy Organic Cotton Tee worn on model", isPrimary: true },
      { url: "/images/products/flat-women-tee-espresso.jpg", alt: "Meera Boxy Organic Cotton Tee unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-cotton-tee-espresso.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Charcoal", hex: "#242424" },
      { name: "Warm Ivory", hex: "#F3EFE6" },
      { name: "Terracotta", hex: "#B95A3B" },
    ],
    material: "100% Organic Combed Cotton (220 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "t-shirts", "everyday-essentials", "casual-comfort"],
    rating: 4.7,
    reviewCount: 89,
    isFeatured: false,
    isNewArrival: false,
    isActive: true,
    stock: 34,
  },
  {
    name: "Jaipur Cropped Twill Jacket",
    slug: "jaipur-cropped-twill-jacket",
    shortDescription: "295 GSM Brushed Cotton Twill · Tailored Crop",
    description:
      "Cropped sand twill jacket combining clean utility pocketing with sharp tailoring.",
    sku: "UT-WJ-007",
    categorySlug: "jackets",
    price: 3899,
    compareAtPrice: 4699,
    images: [
      { url: "/images/products/women-cropped-jacket-sand.jpg", alt: "Jaipur Cropped Twill Jacket worn on model", isPrimary: true },
      { url: "/images/products/flat-women-jacket-sand.jpg", alt: "Jaipur Cropped Twill Jacket unworn on wooden hanger" },
    ],
    thumbnail: "/images/products/women-cropped-jacket-sand.jpg",
    sizes: ["XS", "S", "M", "L"],
    colors: [
      { name: "Sand", hex: "#D8C9B5" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "100% Brushed Cotton Twill (295 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "jackets", "workwear", "travel-collection"],
    rating: 4.9,
    reviewCount: 54,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 9,
  },
  {
    name: "Aara Oatmeal French Terry Hoodie",
    slug: "aara-oatmeal-french-terry-hoodie",
    shortDescription: "340 GSM Unbrushed French Terry · Relaxed Fit",
    description:
      "Breathable loopback French terry pullover hoodie in oatmeal beige.",
    sku: "UT-WH-008",
    categorySlug: "hoodies",
    price: 2799,
    compareAtPrice: 3299,
    images: [
      { url: "/images/products/women-relaxed-hoodie-oat.jpg", alt: "Aara Oatmeal French Terry Hoodie worn on model", isPrimary: true },
      { url: "/images/products/flat-women-hoodie-oat.jpg", alt: "Aara Oatmeal French Terry Hoodie unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-relaxed-hoodie-oat.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Oatmeal", hex: "#DFD5C6" },
      { name: "Terracotta", hex: "#B95A3B" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "100% Cotton Unbrushed French Terry (340 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "hoodies", "casual-comfort", "travel-collection"],
    rating: 4.8,
    reviewCount: 67,
    isFeatured: false,
    isNewArrival: false,
    isActive: true,
    stock: 21,
  },
  {
    name: "Indigo 01 Straight Selvedge Jeans",
    slug: "indigo-01-straight-selvedge-jeans",
    shortDescription: "13.5 oz Raw Indigo Cotton Denim · Straight Fit",
    description:
      "Woven on vintage shuttle looms in Gujarat with a classic straight leg.",
    sku: "UT-MD-009",
    categorySlug: "jeans",
    price: 3999,
    compareAtPrice: 4799,
    images: [
      { url: "/images/products/selvedge-jeans-indigo.jpg", alt: "Indigo 01 Straight Selvedge Jeans worn on model", isPrimary: true },
      { url: "/images/products/flat-selvedge-jeans-indigo.jpg", alt: "Indigo 01 Straight Selvedge Jeans unworn flat-lay" },
    ],
    thumbnail: "/images/products/selvedge-jeans-indigo.jpg",
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Raw Indigo", hex: "#1E3356" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "100% Cotton 13.5 oz Shuttle-Loom Selvedge Denim",
    brand: "URBAN THREADS",
    tags: ["men", "jeans", "everyday-essentials", "streetwear"],
    rating: 4.9,
    reviewCount: 112,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 15,
  },
  {
    name: "Kaveri High-Waist Ecru Wide Jeans",
    slug: "kaveri-high-waist-ecru-wide-jeans",
    shortDescription: "12 oz Undyed Cotton Denim · High-Rise Wide Leg",
    description:
      "Natural unbleached ecru denim with a clean high waist and fluid wide leg.",
    sku: "UT-WD-010",
    categorySlug: "jeans",
    price: 3499,
    compareAtPrice: 3999,
    images: [
      { url: "/images/products/women-wide-jeans-ecru.jpg", alt: "Kaveri High-Waist Ecru Wide Jeans worn on model", isPrimary: true },
      { url: "/images/products/flat-women-jeans-ecru.jpg", alt: "Kaveri High-Waist Ecru Wide Jeans unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-wide-jeans-ecru.jpg",
    sizes: ["26", "28", "30", "32", "34"],
    colors: [
      { name: "Ecru", hex: "#EFEAE0" },
      { name: "Raw Indigo", hex: "#1E3356" },
    ],
    material: "100% Unbleached Organic Cotton Denim (12 oz)",
    brand: "URBAN THREADS",
    tags: ["women", "jeans", "everyday-essentials", "weekend-collection"],
    rating: 4.8,
    reviewCount: 83,
    isFeatured: true,
    isNewArrival: false,
    isActive: true,
    stock: 18,
  },
  {
    name: "Atelier Heavy Canvas Carryall Tote",
    slug: "atelier-heavy-canvas-carryall-tote",
    shortDescription: "18 oz Organic Duck Canvas & Vegetable-Tanned Leather",
    description:
      "Structured sand canvas tote with full-grain leather straps and 16-inch laptop sleeve.",
    sku: "UT-AC-011",
    categorySlug: "accessories",
    price: 2299,
    compareAtPrice: 2799,
    images: [
      { url: "/images/products/canvas-tote-sand.jpg", alt: "Atelier Heavy Canvas Carryall Tote studio view", isPrimary: true },
      { url: "/images/products/flat-canvas-tote-sand.jpg", alt: "Atelier Heavy Canvas Carryall Tote flat-lay" },
    ],
    thumbnail: "/images/products/canvas-tote-sand.jpg",
    sizes: ["One Size"],
    colors: [
      { name: "Sand", hex: "#D8C9B5" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "18 oz Organic Cotton Duck Canvas + Full-Grain Leather Trim",
    brand: "URBAN THREADS",
    tags: ["accessories", "workwear", "travel-collection"],
    rating: 4.9,
    reviewCount: 61,
    isFeatured: false,
    isNewArrival: false,
    isActive: true,
    stock: 25,
  },
  {
    name: "Kanpur Full-Grain Leather Belt",
    slug: "kanpur-full-grain-leather-belt",
    shortDescription: "32 mm Vegetable-Tanned Leather · Brushed Brass Buckle",
    description:
      "Hand-cut in Kanpur from single-piece vegetable-tanned full-grain leather.",
    sku: "UT-AC-012",
    categorySlug: "accessories",
    price: 1699,
    compareAtPrice: null,
    images: [
      { url: "/images/products/leather-belt-charcoal.jpg", alt: "Kanpur Full-Grain Leather Belt coiled view", isPrimary: true },
      { url: "/images/products/flat-leather-belt-charcoal.jpg", alt: "Kanpur Full-Grain Leather Belt flat-lay" },
    ],
    thumbnail: "/images/products/leather-belt-charcoal.jpg",
    sizes: ["S (28-30)", "M (32-34)", "L (36-38)"],
    colors: [
      { name: "Charcoal", hex: "#242424" },
      { name: "Terracotta", hex: "#B95A3B" },
    ],
    material: "100% Vegetable-Tanned Full-Grain Leather",
    brand: "URBAN THREADS",
    tags: ["accessories", "workwear", "everyday-essentials"],
    rating: 4.8,
    reviewCount: 47,
    isFeatured: false,
    isNewArrival: false,
    isActive: true,
    stock: 30,
  },
  {
    name: "Malabar Classic Pique Polo",
    slug: "malabar-classic-pique-polo",
    shortDescription: "220 GSM Breathable Cotton Pique · Tailored Fit",
    description:
      "Sharp everyday polo knitted from breathable 220 GSM honeycomb cotton pique in deep navy.",
    sku: "UT-MP-013",
    categorySlug: "polos",
    price: 1799,
    compareAtPrice: 2199,
    images: [
      { url: "/images/products/men-polo-navy.jpg", alt: "Malabar Classic Pique Polo worn on model", isPrimary: true },
      { url: "/images/products/flat-polo-navy.jpg", alt: "Malabar Classic Pique Polo unworn flat-lay" },
    ],
    thumbnail: "/images/products/men-polo-navy.jpg",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49" },
      { name: "Warm Ivory", hex: "#F3EFE6" },
      { name: "Olive Green", hex: "#4B5B44" },
    ],
    material: "100% Combed Cotton Honeycomb Pique (220 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "polos", "workwear", "weekend-collection", "everyday-essentials"],
    rating: 4.8,
    reviewCount: 84,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 26,
  },
  {
    name: "Colaba Washed Oxford Shirt",
    slug: "colaba-washed-oxford-shirt",
    shortDescription: "100% Heavyweight Cotton Oxford · Smart Casual",
    description:
      "Garment-washed muted sky-blue Oxford button-down shirt for office and weekend wear.",
    sku: "UT-MS-014",
    categorySlug: "shirts",
    price: 2399,
    compareAtPrice: 2899,
    images: [
      { url: "/images/products/men-oxford-shirt-sky.jpg", alt: "Colaba Washed Oxford Shirt worn on model", isPrimary: true },
      { url: "/images/products/flat-oxford-shirt-sky.jpg", alt: "Colaba Washed Oxford Shirt unworn on wooden hanger" },
    ],
    thumbnail: "/images/products/men-oxford-shirt-sky.jpg",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Sky Blue", hex: "#6B89A8" },
      { name: "Warm Ivory", hex: "#F3EFE6" },
    ],
    material: "100% Combed Basketweave Cotton Oxford (185 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "shirts", "workwear", "everyday-essentials"],
    rating: 4.8,
    reviewCount: 59,
    isFeatured: false,
    isNewArrival: true,
    isActive: true,
    stock: 22,
  },
  {
    name: "Kala Ghoda Oversized Drop-Shoulder Tee",
    slug: "kala-ghoda-oversized-drop-shoulder-tee",
    shortDescription: "260 GSM Washed Heavy Cotton · Boxy Street Fit",
    description:
      "260 GSM pigment-washed charcoal cotton tee with dropped shoulders and thick mock-rib collar.",
    sku: "UT-MT-015",
    categorySlug: "t-shirts",
    price: 1499,
    compareAtPrice: 1899,
    images: [
      { url: "/images/products/men-graphic-tee-charcoal.jpg", alt: "Kala Ghoda Oversized Tee worn on model", isPrimary: true },
      { url: "/images/products/flat-graphic-tee-charcoal.jpg", alt: "Kala Ghoda Oversized Tee unworn flat-lay" },
    ],
    thumbnail: "/images/products/men-graphic-tee-charcoal.jpg",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Washed Charcoal", hex: "#2A2A2D" },
      { name: "Olive Green", hex: "#4B5B44" },
    ],
    material: "100% Heavyweight Combed Cotton (260 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "t-shirts", "streetwear", "casual-comfort"],
    rating: 4.9,
    reviewCount: 73,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 31,
  },
  {
    name: "Konkan Utility Cargo Trousers",
    slug: "konkan-utility-cargo-trousers",
    shortDescription: "280 GSM Cotton Ripstop Twill · Tapered Fit",
    description:
      "Durable olive cotton twill cargo trousers with gusseted flap pockets and tapered leg.",
    sku: "UT-MTR-016",
    categorySlug: "trousers",
    price: 2999,
    compareAtPrice: 3599,
    images: [
      { url: "/images/products/men-cargo-trousers-olive.jpg", alt: "Konkan Utility Cargo Trousers worn on model", isPrimary: true },
      { url: "/images/products/flat-cargo-olive.jpg", alt: "Konkan Utility Cargo Trousers unworn flat-lay" },
    ],
    thumbnail: "/images/products/men-cargo-trousers-olive.jpg",
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Olive Green", hex: "#4B5B44" },
      { name: "Stone", hex: "#C8BDA9" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "98% Cotton, 2% Elastane Comfort Twill (280 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "trousers", "streetwear", "travel-collection"],
    rating: 4.8,
    reviewCount: 68,
    isFeatured: false,
    isNewArrival: true,
    isActive: true,
    stock: 20,
  },
  {
    name: "Marine Drive Lightweight Bomber",
    slug: "marine-drive-lightweight-bomber",
    shortDescription: "Water-Repellent Cotton-Nylon · All-Season Layer",
    description:
      "Sleek matte deep-navy bomber in breathable cotton-nylon blend with brushed-metal two-way zip.",
    sku: "UT-MJ-017",
    categorySlug: "jackets",
    price: 4299,
    compareAtPrice: 4999,
    images: [
      { url: "/images/products/men-bomber-jacket-navy.jpg", alt: "Marine Drive Lightweight Bomber worn on model", isPrimary: true },
      { url: "/images/products/flat-bomber-jacket-navy.jpg", alt: "Marine Drive Lightweight Bomber unworn on wooden hanger" },
    ],
    thumbnail: "/images/products/men-bomber-jacket-navy.jpg",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "68% Cotton, 32% Matte Recycled Nylon",
    brand: "URBAN THREADS",
    tags: ["men", "jackets", "streetwear", "travel-collection"],
    rating: 4.9,
    reviewCount: 51,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 14,
  },
  {
    name: "Goa Tailored Twill Chino Shorts",
    slug: "goa-tailored-twill-chino-shorts",
    shortDescription: "250 GSM Brushed Cotton Twill · 8-Inch Inseam",
    description:
      "Crisp warm-stone twill shorts tailored with a clean 8-inch inseam.",
    sku: "UT-MSH-018",
    categorySlug: "trousers",
    price: 1699,
    compareAtPrice: 1999,
    images: [
      { url: "/images/products/men-chino-shorts-stone.jpg", alt: "Goa Tailored Twill Chino Shorts worn on model", isPrimary: true },
      { url: "/images/products/flat-chino-shorts-stone.jpg", alt: "Goa Tailored Twill Chino Shorts unworn flat-lay" },
    ],
    thumbnail: "/images/products/men-chino-shorts-stone.jpg",
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Warm Stone", hex: "#D2C6B2" },
      { name: "Deep Navy", hex: "#1A2B49" },
      { name: "Olive Green", hex: "#4B5B44" },
    ],
    material: "98% Cotton, 2% Elastane Brushed Twill (250 GSM)",
    brand: "URBAN THREADS",
    tags: ["men", "trousers", "weekend-collection", "travel-collection"],
    rating: 4.7,
    reviewCount: 44,
    isFeatured: false,
    isNewArrival: false,
    isActive: true,
    stock: 29,
  },
  {
    name: "Udaipur Linen-Blend Midi Dress",
    slug: "udaipur-linen-blend-midi-dress",
    shortDescription: "Breathable Linen-Cotton · A-Line Midi Silhouette",
    description:
      "Sleeveless A-line midi dress in rich burgundy wine with square neckline and side pockets.",
    sku: "UT-WDR-019",
    categorySlug: "dresses",
    price: 3499,
    compareAtPrice: 4199,
    images: [
      { url: "/images/products/women-midi-dress-burgundy.jpg", alt: "Udaipur Linen-Blend Midi Dress worn on model", isPrimary: true },
      { url: "/images/products/flat-women-midi-burgundy.jpg", alt: "Udaipur Linen-Blend Midi Dress unworn on hanger" },
    ],
    thumbnail: "/images/products/women-midi-dress-burgundy.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Burgundy Wine", hex: "#7A2434" },
      { name: "Charcoal", hex: "#242424" },
    ],
    material: "55% European Flax Linen, 45% Organic Cotton",
    brand: "URBAN THREADS",
    tags: ["women", "dresses", "weekend-collection", "travel-collection"],
    rating: 4.9,
    reviewCount: 74,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 16,
  },
  {
    name: "Nila Ribbed Organic Knit Top",
    slug: "nila-ribbed-organic-knit-top",
    shortDescription: "230 GSM Fine-Ribbed Cotton · Fitted Sleeveless",
    description:
      "Mock-neck sleeveless organic rib-knit top in soft ivory.",
    sku: "UT-WTP-020",
    categorySlug: "tops",
    price: 1299,
    compareAtPrice: 1599,
    images: [
      { url: "/images/products/women-ribbed-top-ivory.jpg", alt: "Nila Ribbed Organic Knit Top worn on model", isPrimary: true },
      { url: "/images/products/flat-women-ribbed-ivory.jpg", alt: "Nila Ribbed Organic Knit Top unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-ribbed-top-ivory.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Soft Ivory", hex: "#F4F0E8" },
      { name: "Charcoal", hex: "#242424" },
      { name: "Burgundy", hex: "#7A2434" },
    ],
    material: "95% Organic Cotton, 5% Elastane 2x2 Rib (230 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "tops", "everyday-essentials", "workwear"],
    rating: 4.8,
    reviewCount: 62,
    isFeatured: false,
    isNewArrival: true,
    isActive: true,
    stock: 30,
  },
  {
    name: "Coorg Olive Linen Co-ord Set",
    slug: "coorg-olive-linen-coord-set",
    shortDescription: "2-Piece Pure Linen Camp Shirt & Wide Trousers",
    description:
      "Olive-sage two-piece pure linen camp-collar shirt and matching wide-leg trousers.",
    sku: "UT-WCO-021",
    categorySlug: "tops",
    price: 4499,
    compareAtPrice: 5299,
    images: [
      { url: "/images/products/women-coord-set-olive.jpg", alt: "Coorg Olive Linen Co-ord Set worn on model", isPrimary: true },
      { url: "/images/products/flat-women-coord-olive.jpg", alt: "Coorg Olive Linen Co-ord Set unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-coord-set-olive.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Olive Sage", hex: "#4B5B44" },
      { name: "Sand", hex: "#D8C9B5" },
    ],
    material: "100% Pure European Flax Linen (160 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "tops", "trousers", "weekend-collection", "travel-collection"],
    rating: 4.9,
    reviewCount: 49,
    isFeatured: true,
    isNewArrival: true,
    isActive: true,
    stock: 13,
  },
  {
    name: "Nariman High-Waist Pleated Trousers",
    slug: "nariman-high-waist-pleated-trousers",
    shortDescription: "Fluid Cotton-Tencel Twill · Straight Tailored Leg",
    description:
      "Deep navy double-pleated high-waist straight tailored trousers.",
    sku: "UT-WTR-022",
    categorySlug: "trousers",
    price: 2999,
    compareAtPrice: 3599,
    images: [
      { url: "/images/products/women-tailored-trousers-navy.jpg", alt: "Nariman High-Waist Pleated Trousers worn on model", isPrimary: true },
      { url: "/images/products/flat-women-trousers-navy.jpg", alt: "Nariman High-Waist Pleated Trousers unworn on hanger" },
    ],
    thumbnail: "/images/products/women-tailored-trousers-navy.jpg",
    sizes: ["26", "28", "30", "32", "34"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49" },
      { name: "Charcoal", hex: "#242424" },
      { name: "Sand", hex: "#D8C9B5" },
    ],
    material: "62% Cotton, 36% Tencel Lyocell, 2% Elastane",
    brand: "URBAN THREADS",
    tags: ["women", "trousers", "workwear", "everyday-essentials"],
    rating: 4.8,
    reviewCount: 57,
    isFeatured: false,
    isNewArrival: true,
    isActive: true,
    stock: 21,
  },
  {
    name: "Sienna Drop-Shoulder Crew Sweatshirt",
    slug: "sienna-drop-shoulder-crew-sweatshirt",
    shortDescription: "350 GSM Brushed Cotton Terry · Relaxed Fit",
    description:
      "Muted terracotta relaxed drop-shoulder crew-neck sweatshirt in 350 GSM cotton terry.",
    sku: "UT-WSW-023",
    categorySlug: "hoodies",
    price: 2299,
    compareAtPrice: 2799,
    images: [
      { url: "/images/products/women-sweatshirt-terracotta.jpg", alt: "Sienna Drop-Shoulder Crew Sweatshirt worn on model", isPrimary: true },
      { url: "/images/products/flat-women-sweatshirt-terracotta.jpg", alt: "Sienna Drop-Shoulder Crew Sweatshirt unworn flat-lay" },
    ],
    thumbnail: "/images/products/women-sweatshirt-terracotta.jpg",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Terracotta", hex: "#B95A3B" },
      { name: "Oatmeal", hex: "#DFD5C6" },
    ],
    material: "100% Combed Cotton Terry (350 GSM)",
    brand: "URBAN THREADS",
    tags: ["women", "hoodies", "casual-comfort", "streetwear"],
    rating: 4.8,
    reviewCount: 41,
    isFeatured: false,
    isNewArrival: true,
    isActive: true,
    stock: 24,
  },
];

async function seed() {
  loadEnvFile();

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "urban_threads";

  if (!uri) {
    console.error(
      "ERROR: MONGODB_URI is not set. Add it to .env.local before running npm run db:seed.",
    );
    process.exit(1);
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  try {
    await client.connect();
    const db = client.db(dbName);
    const categoriesCol = db.collection("categories");
    const productsCol = db.collection("products");

    console.log(`Connected to MongoDB database "${dbName}".`);

    await Promise.all([
      categoriesCol.createIndexes([
        { key: { slug: 1 }, unique: true, name: "idx_categories_slug_unique" },
        { key: { parentId: 1 }, name: "idx_categories_parent_id" },
        { key: { isActive: 1 }, name: "idx_categories_is_active" },
        { key: { displayOrder: 1 }, name: "idx_categories_display_order" },
      ]),
      productsCol.createIndexes([
        { key: { slug: 1 }, unique: true, name: "idx_products_slug_unique" },
        { key: { sku: 1 }, unique: true, name: "idx_products_sku_unique" },
        { key: { categoryId: 1 }, name: "idx_products_category_id" },
        { key: { isActive: 1 }, name: "idx_products_is_active" },
        { key: { isFeatured: 1 }, name: "idx_products_is_featured" },
        { key: { isNewArrival: 1 }, name: "idx_products_is_new_arrival" },
        { key: { price: 1 }, name: "idx_products_price" },
        { key: { createdAt: -1 }, name: "idx_products_created_at" },
      ]),
    ]);

    const now = new Date();
    const categoryIdBySlug = new Map();
    let categoriesInserted = 0;
    let categoriesUpdated = 0;

    for (const cat of SEED_CATEGORIES) {
      const res = await categoriesCol.updateOne(
        { slug: cat.slug },
        {
          $set: { ...cat, updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );

      if (res.upsertedCount > 0) categoriesInserted += 1;
      else if (res.modifiedCount > 0) categoriesUpdated += 1;

      const doc = await categoriesCol.findOne(
        { slug: cat.slug },
        { projection: { _id: 1 } },
      );
      if (doc) categoryIdBySlug.set(cat.slug, doc._id);
    }

    let productsInserted = 0;
    let productsUpdated = 0;

    for (const prod of SEED_PRODUCTS) {
      const categoryId = categoryIdBySlug.get(prod.categorySlug);
      if (!categoryId) {
        throw new Error(
          `Missing categoryId for categorySlug "${prod.categorySlug}" on product "${prod.slug}"`,
        );
      }

      const res = await productsCol.updateOne(
        { slug: prod.slug },
        {
          $set: { ...prod, categoryId, updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );

      if (res.upsertedCount > 0) productsInserted += 1;
      else if (res.modifiedCount > 0) productsUpdated += 1;
    }

    const [totalCategories, totalProducts] = await Promise.all([
      categoriesCol.countDocuments(),
      productsCol.countDocuments(),
    ]);

    console.log(
      `Categories: ${categoriesInserted} inserted, ${categoriesUpdated} updated (total in DB: ${totalCategories})`,
    );
    console.log(
      `Products:   ${productsInserted} inserted, ${productsUpdated} updated (total in DB: ${totalProducts})`,
    );
    console.log("Seed completed cleanly.");
  } finally {
    await client.close();
  }
}

seed().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
