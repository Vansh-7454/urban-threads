import type {
  CollectionSlug,
  ColorFamilySlug,
  Product,
  ProductCategorySlug,
  ShopFilterState,
} from "@/types/storefront";

export const MOCK_PRODUCTS: Product[] = [
  /* ===================== MEN'S COLLECTION (12 PRODUCTS) ===================== */
  {
    id: "ut-prod-001",
    name: "Kora Heavyweight Supima Tee",
    slug: "kora-heavyweight-supima-tee",
    subtitle: "240 GSM Combed Supima Cotton · Relaxed Fit",
    description:
      "Cut from long-staple 240 GSM Supima cotton knit in Tiruppur, the Kora Tee holds a clean architectural drape without clinging. Finished with a ribbed crew collar that resists sagging wash after wash.",
    price: 1299,
    originalPrice: 1699,
    category: "t-shirts",
    department: "men",
    tags: ["men", "t-shirts", "everyday-essentials", "travel-collection"],
    collections: ["everyday-essentials", "travel-collection", "bestsellers"],
    colorFamilies: ["whites-neutrals", "black-grey", "earth-tones"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/supima-tee-ivory.jpg",
        alt: "Kora Heavyweight Supima Tee in Warm Ivory worn on model",
      },
      {
        url: "/images/products/flat-supima-tee-ivory.jpg",
        alt: "Kora Heavyweight Supima Tee in Warm Ivory unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 142,
    featured: true,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 28,
    fabric: "100% Long-Staple Supima Cotton (240 GSM)",
    fit: "Relaxed modern fit with slightly dropped shoulders",
    care: ["Machine wash cold", "Do not bleach", "Dry flat in shade"],
    details: [
      "Pre-shrunk enzyme-washed jersey",
      "Reinforced 1x1 rib neckband",
      "Knitted and stitched in Tiruppur, India",
    ],
    sku: "UT-MT-001",
  },
  {
    id: "ut-prod-002",
    name: "Alibaug Pure Linen Shirt",
    slug: "alibaug-pure-linen-shirt",
    subtitle: "100% European Flax Linen · Tailored Relaxed",
    description:
      "Designed for humid coastal afternoons and effortless evening transitions, the Alibaug Shirt is woven from breathable 160 GSM pure flax linen with mother-of-pearl buttons.",
    price: 2899,
    originalPrice: 3499,
    category: "shirts",
    department: "men",
    tags: ["men", "shirts", "workwear", "weekend-collection", "travel-collection"],
    collections: ["workwear", "weekend-collection", "travel-collection", "bestsellers"],
    colorFamilies: ["earth-tones", "whites-neutrals", "black-grey"],
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/linen-shirt-sand.jpg",
        alt: "Alibaug Pure Linen Shirt in Sand worn on model",
      },
      {
        url: "/images/products/flat-linen-shirt-sand.jpg",
        alt: "Alibaug Pure Linen Shirt in Sand unworn on wooden hanger",
      },
    ],
    rating: 4.9,
    reviewCount: 98,
    featured: true,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 16,
    fabric: "100% Pure European Flax Linen (160 GSM)",
    fit: "Tailored relaxed fit; take your usual size",
    care: ["Gentle cold wash", "Line dry in shade", "Steam while damp"],
    details: [
      "Genuine mother-of-pearl buttons",
      "Single mitred chest pocket",
      "Garment-washed for softness from day one",
    ],
    sku: "UT-MS-002",
  },
  {
    id: "ut-prod-003",
    name: "Deccan Heavyweight Fleece Hoodie",
    slug: "deccan-heavyweight-fleece-hoodie",
    subtitle: "380 GSM Brushed Cotton Fleece · Boxy Fit",
    description:
      "A structured pullover hoodie crafted in rich muted terracotta from 380 GSM brushed cotton fleece. Features a double-lined hood with no drawstrings for a crisp minimalist profile.",
    price: 3199,
    originalPrice: 3899,
    category: "hoodies",
    department: "men",
    tags: ["men", "hoodies", "casual-comfort", "streetwear"],
    collections: ["casual-comfort", "streetwear", "trending"],
    colorFamilies: ["earth-tones", "black-grey", "whites-neutrals"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
      { name: "Muted Mauve", hex: "#B99AAE", family: "reds-burgundy" },
      { name: "Oatmeal Cream", hex: "#EFE8DC", family: "whites-neutrals" },
    ],
    images: [
      {
        url: "/images/products/terracotta-hoodie.jpg",
        alt: "Deccan Heavyweight Fleece Hoodie in Terracotta worn on model",
      },
      {
        url: "/images/products/flat-terracotta-hoodie.jpg",
        alt: "Deccan Heavyweight Fleece Hoodie in Terracotta unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 76,
    featured: true,
    bestseller: false,
    trending: true,
    newArrival: false,
    stock: 19,
    fabric: "100% Combed Cotton Loopback Fleece (380 GSM)",
    fit: "Boxy structured silhouette with ribbed hem and cuffs",
    care: ["Cold wash inside out", "Do not bleach", "Dry flat"],
    details: [
      "Double-layered structured hood",
      "Bar-tacked kangaroo pocket",
      "Zero-polyester breathable cotton interior",
    ],
    sku: "UT-MH-003",
  },
  {
    id: "ut-prod-004",
    name: "Bandra Twill Utility Overshirt",
    slug: "bandra-twill-utility-overshirt",
    subtitle: "310 GSM Organic Cotton Twill · Layering Piece",
    description:
      "Bridging the gap between a shirt and a light jacket, the Bandra Overshirt is cut from rugged yet supple 310 GSM organic cotton twill. Built for year-round layering over tees.",
    price: 3699,
    originalPrice: 4499,
    category: "jackets",
    department: "men",
    tags: ["men", "jackets", "streetwear", "travel-collection"],
    collections: ["streetwear", "travel-collection", "new-arrivals"],
    colorFamilies: ["greens", "black-grey", "earth-tones"],
    sizes: ["S", "M", "L", "XL"],
    colors: [
      {
        name: "Sage Olive",
        hex: "#4B5B44",
        family: "greens",
        image: "/images/products/sage-linen-overshirt.jpg",
      },
      {
        name: "Charcoal",
        hex: "#242424",
        family: "black-grey",
        image: "/images/products/charcoal-overshirt-jacket.jpg",
      },
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/sage-linen-overshirt.jpg",
        alt: "Bandra Twill Utility Overshirt in Sage Olive worn on model",
      },
      {
        url: "/images/products/flat-sage-overshirt.jpg",
        alt: "Bandra Twill Utility Overshirt in Sage Olive unworn on wooden hanger",
      },
      {
        url: "/images/products/charcoal-overshirt-jacket.jpg",
        alt: "Bandra Twill Utility Overshirt in Charcoal",
      },
    ],
    rating: 4.9,
    reviewCount: 64,
    featured: true,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 12,
    fabric: "100% Organic Cotton Cavalry Twill (310 GSM)",
    fit: "Relaxed straight cut designed to layer over knitwear",
    care: ["Cold gentle wash", "Hang dry in shade", "Medium iron"],
    details: [
      "Dual buttoned utility chest pockets + side welt pockets",
      "Matte corozo nut buttons",
      "Clean felled interior seams",
    ],
    sku: "UT-MJ-004",
  },
  {
    id: "ut-prod-009",
    name: "Indigo 01 Straight Selvedge Jeans",
    slug: "indigo-01-straight-selvedge-jeans",
    subtitle: "13.5 oz Raw Indigo Cotton Denim · Straight Fit",
    description:
      "Woven on vintage shuttle looms in Gujarat, our signature 13.5 oz raw indigo denim breaks in to mould uniquely to its wearer. Clean straight leg with minimal tonal topstitching.",
    price: 3999,
    originalPrice: 4799,
    category: "jeans",
    department: "men",
    tags: ["men", "jeans", "everyday-essentials", "streetwear"],
    collections: ["everyday-essentials", "streetwear", "bestsellers"],
    colorFamilies: ["blues", "black-grey"],
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Raw Indigo", hex: "#1E3356", family: "blues" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/selvedge-jeans-indigo.jpg",
        alt: "Indigo 01 Straight Selvedge Jeans worn on model",
      },
      {
        url: "/images/products/flat-selvedge-jeans-indigo.jpg",
        alt: "Indigo 01 Straight Selvedge Jeans unworn studio flat-lay",
      },
    ],
    rating: 4.9,
    reviewCount: 112,
    featured: true,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 15,
    fabric: "100% Cotton 13.5 oz Shuttle-Loom Selvedge Denim",
    fit: "Mid-rise classic straight leg",
    care: ["Wash sparingly in cold water", "Hang dry in shade"],
    details: [
      "Custom brushed-brass hardware and YKK zip fly",
      "Red-line selvedge outseam",
      "Chain-stitched hem",
    ],
    sku: "UT-MD-009",
  },
  {
    id: "ut-prod-013",
    name: "Malabar Classic Pique Polo",
    slug: "malabar-classic-pique-polo",
    subtitle: "220 GSM Breathable Cotton Pique · Tailored Fit",
    description:
      "A sharp everyday polo knitted from breathable 220 GSM honeycomb cotton pique in deep navy. Designed with a clean flat-knit collar that stays structured from morning meetings to weekend lunches.",
    price: 1799,
    originalPrice: 2199,
    category: "polos",
    department: "men",
    tags: ["men", "polos", "workwear", "weekend-collection", "everyday-essentials"],
    collections: ["workwear", "weekend-collection", "everyday-essentials", "bestsellers"],
    colorFamilies: ["blues", "whites-neutrals", "greens"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49", family: "blues" },
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
      { name: "Olive Green", hex: "#4B5B44", family: "greens" },
    ],
    images: [
      {
        url: "/images/products/men-polo-navy.jpg",
        alt: "Malabar Classic Pique Polo in Deep Navy worn on model",
      },
      {
        url: "/images/products/flat-polo-navy.jpg",
        alt: "Malabar Classic Pique Polo in Deep Navy unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 84,
    featured: true,
    bestseller: true,
    trending: true,
    newArrival: true,
    stock: 26,
    fabric: "100% Combed Cotton Honeycomb Pique (220 GSM)",
    fit: "Tailored regular fit with side hem vents",
    care: ["Machine wash cold", "Dry flat", "Warm iron"],
    details: [
      "Matte tonal 2-button placket",
      "Anti-curl rib collar and sleeve cuffs",
      "Breathable open-weave pique knit",
    ],
    sku: "UT-MP-013",
  },
  {
    id: "ut-prod-014",
    name: "Colaba Washed Oxford Shirt",
    slug: "colaba-washed-oxford-shirt",
    subtitle: "100% Heavyweight Cotton Oxford · Smart Casual",
    description:
      "Garment-washed for broken-in softness, our muted sky-blue Oxford shirt balances crisp office polish with relaxed weekend versatility. Cut with a classic button-down collar and box-pleat back.",
    price: 2399,
    originalPrice: 2899,
    category: "shirts",
    department: "men",
    tags: ["men", "shirts", "workwear", "everyday-essentials"],
    collections: ["workwear", "everyday-essentials", "new-arrivals"],
    colorFamilies: ["blues", "whites-neutrals"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Sky Blue", hex: "#6B89A8", family: "blues" },
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
    ],
    images: [
      {
        url: "/images/products/men-oxford-shirt-sky.jpg",
        alt: "Colaba Washed Oxford Shirt in Sky Blue worn on model",
      },
      {
        url: "/images/products/flat-oxford-shirt-sky.jpg",
        alt: "Colaba Washed Oxford Shirt in Sky Blue unworn on wooden hanger",
      },
    ],
    rating: 4.8,
    reviewCount: 59,
    featured: false,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 22,
    fabric: "100% Combed Basketweave Cotton Oxford (185 GSM)",
    fit: "Classic tailored fit",
    care: ["Machine wash cold", "Line dry", "Warm iron"],
    details: [
      "Button-down collar with subtle roll",
      "Curved hem suited for tucked or untucked wear",
      "Single chest pocket",
    ],
    sku: "UT-MS-014",
  },
  {
    id: "ut-prod-015",
    name: "Kala Ghoda Oversized Drop-Shoulder Tee",
    slug: "kala-ghoda-oversized-drop-shoulder-tee",
    subtitle: "260 GSM Washed Heavy Cotton · Boxy Street Fit",
    description:
      "Our heaviest urban tee—cut in 260 GSM pigment-washed charcoal cotton with dropped shoulders, wider elbow-skimming sleeves, and a thick mock-rib collar.",
    price: 1499,
    originalPrice: 1899,
    category: "t-shirts",
    department: "men",
    tags: ["men", "t-shirts", "streetwear", "casual-comfort"],
    collections: ["streetwear", "casual-comfort", "new-arrivals"],
    colorFamilies: ["black-grey", "greens"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Washed Charcoal", hex: "#2A2A2D", family: "black-grey" },
      { name: "Olive Green", hex: "#4B5B44", family: "greens" },
    ],
    images: [
      {
        url: "/images/products/men-graphic-tee-charcoal.jpg",
        alt: "Kala Ghoda Oversized Drop-Shoulder Tee in Washed Charcoal worn on model",
      },
      {
        url: "/images/products/flat-graphic-tee-charcoal.jpg",
        alt: "Kala Ghoda Oversized Drop-Shoulder Tee in Washed Charcoal unworn studio flat-lay",
      },
    ],
    rating: 4.9,
    reviewCount: 73,
    featured: true,
    bestseller: true,
    trending: true,
    newArrival: true,
    stock: 31,
    fabric: "100% Heavyweight Combed Cotton (260 GSM)",
    fit: "Oversized drop-shoulder silhouette",
    care: ["Wash cold inside out", "Dry flat in shade"],
    details: [
      "Garment pigment-washed for rich charcoal depth",
      "Thick 2.5 cm ribbed collar",
      "Double-needle hem stitching",
    ],
    sku: "UT-MT-015",
  },
  {
    id: "ut-prod-016",
    name: "Konkan Utility Cargo Trousers",
    slug: "konkan-utility-cargo-trousers",
    subtitle: "280 GSM Cotton Ripstop Twill · Tapered Fit",
    description:
      "Clean, modern cargo trousers without the bulk. Cut from durable olive cotton twill with gusseted flap pockets, articulated knees, and a refined tapered ankle.",
    price: 2999,
    originalPrice: 3599,
    category: "trousers",
    department: "men",
    tags: ["men", "trousers", "streetwear", "travel-collection"],
    collections: ["streetwear", "travel-collection", "trending"],
    colorFamilies: ["greens", "earth-tones", "black-grey"],
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Olive Green", hex: "#4B5B44", family: "greens" },
      { name: "Stone", hex: "#C8BDA9", family: "earth-tones" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/men-cargo-trousers-olive.jpg",
        alt: "Konkan Utility Cargo Trousers in Olive Green worn on model",
      },
      {
        url: "/images/products/flat-cargo-olive.jpg",
        alt: "Konkan Utility Cargo Trousers in Olive Green unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 68,
    featured: false,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 20,
    fabric: "98% Cotton, 2% Elastane Comfort Twill (280 GSM)",
    fit: "Relaxed thigh with clean tapered leg",
    care: ["Cold machine wash", "Line dry"],
    details: [
      "Concealed snap-flap cargo pockets",
      "Reinforced belt loops & YKK zipper",
      "Subtle comfort stretch for travel days",
    ],
    sku: "UT-MTR-016",
  },
  {
    id: "ut-prod-017",
    name: "Marine Drive Lightweight Bomber",
    slug: "marine-drive-lightweight-bomber",
    subtitle: "Water-Repellent Cotton-Nylon · All-Season Layer",
    description:
      "A sleek matte deep-navy bomber crafted in breathable cotton-nylon blend with brushed-metal two-way zip, fine rib trims, and interior travel pockets.",
    price: 4299,
    originalPrice: 4999,
    category: "jackets",
    department: "men",
    tags: ["men", "jackets", "streetwear", "travel-collection"],
    collections: ["streetwear", "travel-collection", "new-arrivals"],
    colorFamilies: ["blues", "black-grey"],
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49", family: "blues" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/men-bomber-jacket-navy.jpg",
        alt: "Marine Drive Lightweight Bomber in Deep Navy worn on model",
      },
      {
        url: "/images/products/flat-bomber-jacket-navy.jpg",
        alt: "Marine Drive Lightweight Bomber in Deep Navy unworn on wooden hanger",
      },
    ],
    rating: 4.9,
    reviewCount: 51,
    featured: true,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 14,
    fabric: "68% Cotton, 32% Matte Recycled Nylon",
    fit: "Clean boxy bomber fit",
    care: ["Gentle cold wash", "Hang dry"],
    details: [
      "Two-way brushed metal YKK zipper",
      "Dual welt hand pockets + inner passport pocket",
      "Breathable cotton-voile lining",
    ],
    sku: "UT-MJ-017",
  },
  {
    id: "ut-prod-018",
    name: "Goa Tailored Twill Chino Shorts",
    slug: "goa-tailored-twill-chino-shorts",
    subtitle: "250 GSM Brushed Cotton Twill · 8-Inch Inseam",
    description:
      "Crisp warm-stone twill shorts tailored with a clean 8-inch inseam, French fly closure, and soft garment-washed handfeel built for tropical weekends and getaways.",
    price: 1699,
    originalPrice: 1999,
    category: "trousers",
    department: "men",
    tags: ["men", "trousers", "weekend-collection", "travel-collection"],
    collections: ["weekend-collection", "travel-collection"],
    colorFamilies: ["earth-tones", "blues", "greens"],
    sizes: ["28", "30", "32", "34", "36"],
    colors: [
      { name: "Warm Stone", hex: "#D2C6B2", family: "earth-tones" },
      { name: "Deep Navy", hex: "#1A2B49", family: "blues" },
      { name: "Olive Green", hex: "#4B5B44", family: "greens" },
    ],
    images: [
      {
        url: "/images/products/men-chino-shorts-stone.jpg",
        alt: "Goa Tailored Twill Chino Shorts in Warm Stone worn on model",
      },
      {
        url: "/images/products/flat-chino-shorts-stone.jpg",
        alt: "Goa Tailored Twill Chino Shorts in Warm Stone unworn studio flat-lay",
      },
    ],
    rating: 4.7,
    reviewCount: 44,
    featured: false,
    bestseller: false,
    trending: false,
    newArrival: false,
    stock: 29,
    fabric: "98% Cotton, 2% Elastane Brushed Twill (250 GSM)",
    fit: "Tailored above-the-knee 8-inch inseam",
    care: ["Machine wash cold", "Line dry"],
    details: [
      "Deep side slant pockets + buttoned welt back pockets",
      "Pre-washed for zero shrinkage",
      "Breathable cotton pocketing",
    ],
    sku: "UT-MSH-018",
  },

  /* ===================== WOMEN'S COLLECTION (11 PRODUCTS) ===================== */
  {
    id: "ut-prod-005",
    name: "Zoya Relaxed Linen Shirt",
    slug: "zoya-relaxed-linen-shirt",
    subtitle: "100% Breathable Flax Linen · Fluid Drape",
    description:
      "An effortless warm-ivory linen shirt tailored with a softly dropped shoulder, concealed placket, and extended cuffs. Pairs seamlessly with high-waisted denim or tailored trousers.",
    price: 2699,
    originalPrice: 3199,
    category: "shirts",
    department: "women",
    tags: ["women", "shirts", "workwear", "everyday-essentials"],
    collections: ["workwear", "everyday-essentials", "bestsellers"],
    colorFamilies: ["whites-neutrals", "earth-tones"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/women-linen-shirt-ivory.jpg",
        alt: "Zoya Relaxed Linen Shirt in Warm Ivory worn on model",
      },
      {
        url: "/images/products/flat-women-linen-ivory.jpg",
        alt: "Zoya Relaxed Linen Shirt in Warm Ivory unworn on wooden hanger",
      },
    ],
    rating: 4.9,
    reviewCount: 118,
    featured: true,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 22,
    fabric: "100% Pure Flax Linen (155 GSM)",
    fit: "Fluid relaxed fit with back box pleat",
    care: ["Gentle cold wash", "Dry in shade", "Light steam"],
    details: [
      "Concealed front button placket",
      "Natural shell buttons",
      "Pre-washed for a supple handfeel",
    ],
    sku: "UT-WS-005",
  },
  {
    id: "ut-prod-006",
    name: "Meera Boxy Organic Cotton Tee",
    slug: "meera-boxy-organic-cotton-tee",
    subtitle: "220 GSM Organic Combed Cotton · Cropped Boxy",
    description:
      "Refined everyday minimalism. The Meera Tee features a clean boxy silhouette that hits right at the high hip, knitted in breathable 220 GSM GOTS-certified organic cotton.",
    price: 1199,
    category: "t-shirts",
    department: "women",
    tags: ["women", "t-shirts", "everyday-essentials", "casual-comfort"],
    collections: ["everyday-essentials", "casual-comfort", "bestsellers"],
    colorFamilies: ["black-grey", "whites-neutrals", "earth-tones"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
      { name: "Warm Ivory", hex: "#F3EFE6", family: "whites-neutrals" },
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/women-cotton-tee-espresso.jpg",
        alt: "Meera Boxy Organic Cotton Tee in Charcoal worn on model",
      },
      {
        url: "/images/products/flat-women-tee-espresso.jpg",
        alt: "Meera Boxy Organic Cotton Tee in Charcoal unworn studio flat-lay",
      },
    ],
    rating: 4.7,
    reviewCount: 89,
    featured: false,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 34,
    fabric: "100% Organic Combed Cotton (220 GSM)",
    fit: "Boxy fit with slightly wider sleeve opening",
    care: ["Machine wash cold", "Dry flat in shade"],
    details: [
      "Opaque mid-heavy jersey that drapes cleanly",
      "Fine-ribbed neckline that sits flat",
      "Ethically crafted in Bengaluru",
    ],
    sku: "UT-WT-006",
  },
  {
    id: "ut-prod-007",
    name: "Jaipur Cropped Twill Jacket",
    slug: "jaipur-cropped-twill-jacket",
    subtitle: "295 GSM Brushed Cotton Twill · Tailored Crop",
    description:
      "Inspired by architectural sand tones, this cropped twill jacket combines clean utility pocketing with sharp tailoring. Light enough for AC offices and cool monsoon evenings.",
    price: 3899,
    originalPrice: 4699,
    category: "jackets",
    department: "women",
    tags: ["women", "jackets", "workwear", "travel-collection"],
    collections: ["workwear", "travel-collection", "trending"],
    colorFamilies: ["earth-tones", "black-grey"],
    sizes: ["XS", "S", "M", "L"],
    colors: [
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/women-cropped-jacket-sand.jpg",
        alt: "Jaipur Cropped Twill Jacket in Sand worn on model",
      },
      {
        url: "/images/products/flat-women-jacket-sand.jpg",
        alt: "Jaipur Cropped Twill Jacket in Sand unworn on wooden hanger",
      },
    ],
    rating: 4.9,
    reviewCount: 54,
    featured: true,
    bestseller: false,
    trending: true,
    newArrival: false,
    stock: 9,
    fabric: "100% Brushed Cotton Twill (295 GSM)",
    fit: "Tailored cropped fit hitting at the waist",
    care: ["Dry clean or cold gentle wash", "Steam to refresh"],
    details: [
      "Structured point collar",
      "Horn-finish tonal buttons",
      "Adjustable waist tabs at back",
    ],
    sku: "UT-WJ-007",
  },
  {
    id: "ut-prod-008",
    name: "Aara Oatmeal French Terry Hoodie",
    slug: "aara-oatmeal-french-terry-hoodie",
    subtitle: "340 GSM Unbrushed French Terry · Relaxed Fit",
    description:
      "Spun in a breathable loopback French terry that works across Indian seasons, the Aara Hoodie delivers lounge-worthy softness with a tailored, elevated finish.",
    price: 2799,
    originalPrice: 3299,
    category: "hoodies",
    department: "women",
    tags: ["women", "hoodies", "casual-comfort", "travel-collection"],
    collections: ["casual-comfort", "travel-collection", "trending"],
    colorFamilies: ["whites-neutrals", "earth-tones", "black-grey"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Oatmeal Cream", hex: "#EFE8DC", family: "whites-neutrals" },
      { name: "Soft Lavender", hex: "#D6C6E1", family: "reds-burgundy" },
      { name: "Soft Plum", hex: "#76536D", family: "reds-burgundy" },
    ],
    images: [
      {
        url: "/images/products/women-relaxed-hoodie-oat.jpg",
        alt: "Aara Oatmeal French Terry Hoodie worn on model",
      },
      {
        url: "/images/products/flat-women-hoodie-oat.jpg",
        alt: "Aara Oatmeal French Terry Hoodie unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 67,
    featured: false,
    bestseller: false,
    trending: true,
    newArrival: false,
    stock: 21,
    fabric: "100% Cotton Unbrushed French Terry (340 GSM)",
    fit: "Relaxed silhouette with clean rib trim",
    care: ["Cold gentle cycle", "Reshape and dry flat"],
    details: [
      "Seam-integrated side pockets",
      "Breathable loopback interior",
      "Garment-dyed for subtle depth",
    ],
    sku: "UT-WH-008",
  },
  {
    id: "ut-prod-010",
    name: "Kaveri High-Waist Ecru Wide Jeans",
    slug: "kaveri-high-waist-ecru-wide-jeans",
    subtitle: "12 oz Undyed Cotton Denim · High-Rise Wide Leg",
    description:
      "Crafted from natural unbleached ecru denim with subtle cotton-seed flecks, the Kaveri Jean elongates the silhouette with a clean high waist and fluid full-length wide leg.",
    price: 3499,
    originalPrice: 3999,
    category: "jeans",
    department: "women",
    tags: ["women", "jeans", "everyday-essentials", "weekend-collection"],
    collections: ["everyday-essentials", "weekend-collection", "bestsellers"],
    colorFamilies: ["whites-neutrals", "blues"],
    sizes: ["26", "28", "30", "32", "34"],
    colors: [
      { name: "Ecru", hex: "#EFEAE0", family: "whites-neutrals" },
      { name: "Raw Indigo", hex: "#1E3356", family: "blues" },
    ],
    images: [
      {
        url: "/images/products/women-wide-jeans-ecru.jpg",
        alt: "Kaveri High-Waist Ecru Wide Jeans worn on model",
      },
      {
        url: "/images/products/flat-women-jeans-ecru.jpg",
        alt: "Kaveri High-Waist Ecru Wide Jeans unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 83,
    featured: true,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 18,
    fabric: "100% Unbleached Organic Cotton Denim (12 oz)",
    fit: "High-rise waist with relaxed wide leg",
    care: ["Machine wash cold", "Line dry in shade"],
    details: [
      "Zero-bleach natural ecru finish saves 40% water",
      "Five-pocket architectural construction",
      "Tonal matte metal shank button",
    ],
    sku: "UT-WD-010",
  },
  {
    id: "ut-prod-019",
    name: "Udaipur Linen-Blend Midi Dress",
    slug: "udaipur-linen-blend-midi-dress",
    subtitle: "Breathable Linen-Cotton · A-Line Midi Silhouette",
    description:
      "An effortless sleeveless A-line midi dress in rich burgundy wine. Tailored with a clean square neckline, hidden side pockets, and a removable tonal waist tie for day-to-evening dressing.",
    price: 3499,
    originalPrice: 4199,
    category: "dresses",
    department: "women",
    tags: ["women", "dresses", "weekend-collection", "travel-collection"],
    collections: ["weekend-collection", "travel-collection", "new-arrivals", "bestsellers"],
    colorFamilies: ["reds-burgundy", "black-grey"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Burgundy Wine", hex: "#7A2434", family: "reds-burgundy" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/women-midi-dress-burgundy.jpg",
        alt: "Udaipur Linen-Blend Midi Dress in Burgundy Wine worn on model",
      },
      {
        url: "/images/products/flat-women-midi-burgundy.jpg",
        alt: "Udaipur Linen-Blend Midi Dress in Burgundy Wine unworn on hanger",
      },
    ],
    rating: 4.9,
    reviewCount: 74,
    featured: true,
    bestseller: true,
    trending: true,
    newArrival: true,
    stock: 16,
    fabric: "55% European Flax Linen, 45% Organic Cotton",
    fit: "Flattering A-line midi length with adjustable tie waist",
    care: ["Gentle cold wash", "Dry in shade", "Steam lightly"],
    details: [
      "Concealed side-seam pockets",
      "Breathable 100% cotton voile lining",
      "Invisible back zipper",
    ],
    sku: "UT-WDR-019",
  },
  {
    id: "ut-prod-020",
    name: "Nila Ribbed Organic Knit Top",
    slug: "nila-ribbed-organic-knit-top",
    subtitle: "230 GSM Fine-Ribbed Cotton · Fitted Sleeveless",
    description:
      "A sleek mock-neck sleeveless knit top in soft ivory that layers effortlessly under jackets or stands cleanly on its own with high-rise denim and tailored trousers.",
    price: 1299,
    originalPrice: 1599,
    category: "tops",
    department: "women",
    tags: ["women", "tops", "everyday-essentials", "workwear"],
    collections: ["everyday-essentials", "workwear", "new-arrivals"],
    colorFamilies: ["whites-neutrals", "black-grey", "reds-burgundy"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Soft Ivory", hex: "#F4F0E8", family: "whites-neutrals" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
      { name: "Burgundy", hex: "#7A2434", family: "reds-burgundy" },
    ],
    images: [
      {
        url: "/images/products/women-ribbed-top-ivory.jpg",
        alt: "Nila Ribbed Organic Knit Top in Soft Ivory worn on model",
      },
      {
        url: "/images/products/flat-women-ribbed-ivory.jpg",
        alt: "Nila Ribbed Organic Knit Top in Soft Ivory unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 62,
    featured: false,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 30,
    fabric: "95% Organic Cotton, 5% Elastane 2x2 Rib (230 GSM)",
    fit: "Close body-skimming fit with gentle stretch",
    care: ["Machine wash cold", "Dry flat"],
    details: [
      "Non-sheer 230 GSM rib knit",
      "Clean bound armholes",
      "Retains shape after repeated washes",
    ],
    sku: "UT-WTP-020",
  },
  {
    id: "ut-prod-021",
    name: "Coorg Olive Linen Co-ord Set",
    slug: "coorg-olive-linen-coord-set",
    subtitle: "2-Piece Pure Linen Camp Shirt & Wide Trousers",
    description:
      "Relaxed luxury for warm Indian days. This olive-sage two-piece set pairs a breezy camp-collar short-sleeve shirt with fluid elastic-back wide-leg linen trousers.",
    price: 4499,
    originalPrice: 5299,
    category: "tops",
    department: "women",
    tags: ["women", "tops", "trousers", "weekend-collection", "travel-collection"],
    collections: ["weekend-collection", "travel-collection", "new-arrivals", "trending"],
    colorFamilies: ["greens", "earth-tones"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Olive Sage", hex: "#4B5B44", family: "greens" },
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/women-coord-set-olive.jpg",
        alt: "Coorg Olive Linen Co-ord Set worn on model",
      },
      {
        url: "/images/products/flat-women-coord-olive.jpg",
        alt: "Coorg Olive Linen Co-ord Set unworn studio flat-lay",
      },
    ],
    rating: 4.9,
    reviewCount: 49,
    featured: true,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 13,
    fabric: "100% Pure European Flax Linen (160 GSM)",
    fit: "Relaxed resort fit; sold as a complete 2-piece set",
    care: ["Gentle cold wash", "Hang dry in shade"],
    details: [
      "Camp-collar shirt with corozo buttons",
      "Wide-leg trousers with side pockets & concealed drawstring",
      "Wear together or style separately",
    ],
    sku: "UT-WCO-021",
  },
  {
    id: "ut-prod-022",
    name: "Nariman High-Waist Pleated Trousers",
    slug: "nariman-high-waist-pleated-trousers",
    subtitle: "Fluid Cotton-Tencel Twill · Straight Tailored Leg",
    description:
      "Sharp enough for boardrooms, comfortable enough for 12-hour days. These deep navy pleated trousers drape smoothly with a clean high waist and full-length straight leg.",
    price: 2999,
    originalPrice: 3599,
    category: "trousers",
    department: "women",
    tags: ["women", "trousers", "workwear", "everyday-essentials"],
    collections: ["workwear", "everyday-essentials", "new-arrivals"],
    colorFamilies: ["blues", "black-grey", "earth-tones"],
    sizes: ["26", "28", "30", "32", "34"],
    colors: [
      { name: "Deep Navy", hex: "#1A2B49", family: "blues" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/women-tailored-trousers-navy.jpg",
        alt: "Nariman High-Waist Pleated Trousers in Deep Navy worn on model",
      },
      {
        url: "/images/products/flat-women-trousers-navy.jpg",
        alt: "Nariman High-Waist Pleated Trousers in Deep Navy unworn on hanger",
      },
    ],
    rating: 4.8,
    reviewCount: 57,
    featured: false,
    bestseller: false,
    trending: false,
    newArrival: true,
    stock: 21,
    fabric: "62% Cotton, 36% Tencel Lyocell, 2% Elastane",
    fit: "High-waisted straight tailored fit",
    care: ["Cold gentle wash", "Steam to press pleats"],
    details: [
      "Double front pleats for fluid drape",
      "Hook-and-bar waistband with zip fly",
      "Deep front slant pockets",
    ],
    sku: "UT-WTR-022",
  },
  {
    id: "ut-prod-023",
    name: "Sienna Drop-Shoulder Crew Sweatshirt",
    slug: "sienna-drop-shoulder-crew-sweatshirt",
    subtitle: "350 GSM Brushed Cotton Terry · Relaxed Fit",
    description:
      "An effortless muted terracotta crew-neck sweatshirt knitted in soft 350 GSM cotton terry with wide ribbed cuffs and a slightly cropped modern hem.",
    price: 2299,
    originalPrice: 2799,
    category: "hoodies",
    department: "women",
    tags: ["women", "hoodies", "casual-comfort", "streetwear"],
    collections: ["casual-comfort", "streetwear", "new-arrivals"],
    colorFamilies: ["earth-tones", "whites-neutrals"],
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
      { name: "Oatmeal", hex: "#DFD5C6", family: "whites-neutrals" },
    ],
    images: [
      {
        url: "/images/products/women-sweatshirt-terracotta.jpg",
        alt: "Sienna Drop-Shoulder Crew Sweatshirt in Terracotta worn on model",
      },
      {
        url: "/images/products/flat-women-sweatshirt-terracotta.jpg",
        alt: "Sienna Drop-Shoulder Crew Sweatshirt in Terracotta unworn studio flat-lay",
      },
    ],
    rating: 4.8,
    reviewCount: 41,
    featured: false,
    bestseller: false,
    trending: true,
    newArrival: true,
    stock: 24,
    fabric: "100% Combed Cotton Terry (350 GSM)",
    fit: "Relaxed drop-shoulder silhouette",
    care: ["Cold machine wash", "Dry flat"],
    details: [
      "Enzyme-washed for cloud-soft feel",
      "Chunky 2x2 rib neckline, cuffs, and hem",
      "Breathable pure cotton construction",
    ],
    sku: "UT-WSW-023",
  },

  /* ===================== ACCESSORIES (2 UNISEX PRODUCTS) ===================== */
  {
    id: "ut-prod-011",
    name: "Atelier Heavy Canvas Carryall Tote",
    slug: "atelier-heavy-canvas-carryall-tote",
    subtitle: "18 oz Organic Duck Canvas & Vegetable-Tanned Leather",
    description:
      "Built for daily commutes and weekend escapes, this structured sand canvas tote comfortably holds a 16-inch laptop, water bottle, and everyday essentials with full-grain leather straps.",
    price: 2299,
    originalPrice: 2799,
    category: "accessories",
    department: "unisex",
    tags: ["accessories", "workwear", "travel-collection"],
    collections: ["workwear", "travel-collection", "bestsellers"],
    colorFamilies: ["earth-tones", "black-grey"],
    sizes: ["One Size"],
    colors: [
      { name: "Sand", hex: "#D8C9B5", family: "earth-tones" },
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
    ],
    images: [
      {
        url: "/images/products/canvas-tote-sand.jpg",
        alt: "Atelier Heavy Canvas Carryall Tote in Sand styled studio view",
      },
      {
        url: "/images/products/flat-canvas-tote-sand.jpg",
        alt: "Atelier Heavy Canvas Carryall Tote in Sand flat-lay view",
      },
    ],
    rating: 4.9,
    reviewCount: 61,
    featured: false,
    bestseller: true,
    trending: false,
    newArrival: false,
    stock: 25,
    fabric: "18 oz Organic Cotton Duck Canvas + Full-Grain Leather Trim",
    fit: "Dimensions: 42 cm × 34 cm × 14 cm",
    care: ["Spot clean canvas with damp cloth", "Condition leather straps"],
    details: [
      "Padded interior 16-inch laptop sleeve",
      "Magnetic brass snap closure + interior zip pocket",
      "Reinforced double-layer base",
    ],
    sku: "UT-AC-011",
  },
  {
    id: "ut-prod-012",
    name: "Kanpur Full-Grain Leather Belt",
    slug: "kanpur-full-grain-leather-belt",
    subtitle: "32 mm Vegetable-Tanned Leather · Brushed Brass Buckle",
    description:
      "Hand-cut in Kanpur from single-piece vegetable-tanned full-grain leather and finished with burnished edges and a solid sand-cast brushed brass buckle that develops a rich patina.",
    price: 1699,
    category: "accessories",
    department: "unisex",
    tags: ["accessories", "workwear", "everyday-essentials"],
    collections: ["workwear", "everyday-essentials"],
    colorFamilies: ["black-grey", "earth-tones"],
    sizes: ["S (28-30)", "M (32-34)", "L (36-38)"],
    colors: [
      { name: "Charcoal", hex: "#242424", family: "black-grey" },
      { name: "Terracotta", hex: "#B95A3B", family: "earth-tones" },
    ],
    images: [
      {
        url: "/images/products/leather-belt-charcoal.jpg",
        alt: "Kanpur Full-Grain Leather Belt in Charcoal coiled studio view",
      },
      {
        url: "/images/products/flat-leather-belt-charcoal.jpg",
        alt: "Kanpur Full-Grain Leather Belt in Charcoal flat-lay detail view",
      },
    ],
    rating: 4.8,
    reviewCount: 47,
    featured: false,
    bestseller: false,
    trending: false,
    newArrival: false,
    stock: 30,
    fabric: "100% Vegetable-Tanned Full-Grain Leather",
    fit: "32 mm classic dress-casual width",
    care: ["Wipe clean with a soft dry cloth", "Store rolled or hung"],
    details: [
      "Solid brushed antique brass buckle",
      "Hand-burnished wax edges",
      "Crafted in small batches in Kanpur, India",
    ],
    sku: "UT-AC-012",
  },
];

export const ALL_AVAILABLE_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "26",
  "28",
  "30",
  "32",
  "34",
  "36",
  "One Size",
] as const;

export const ALL_AVAILABLE_COLORS = [
  { name: "Warm Ivory", hex: "#F3EFE6" },
  { name: "Sand", hex: "#D8C9B5" },
  { name: "Deep Navy", hex: "#1A2B49" },
  { name: "Raw Indigo", hex: "#1E3356" },
  { name: "Sky Blue", hex: "#6B89A8" },
  { name: "Olive Green", hex: "#4B5B44" },
  { name: "Burgundy Wine", hex: "#7A2434" },
  { name: "Terracotta", hex: "#B95A3B" },
  { name: "Charcoal", hex: "#242424" },
] as const;

export function getProductBySlug(slug: string): Product | undefined {
  return MOCK_PRODUCTS.find((p) => p.slug === slug);
}

export function getProductsByCategory(
  categorySlug: ProductCategorySlug,
  gender?: "men" | "women",
): Product[] {
  let list: Product[];

  if (categorySlug === "men") {
    list = MOCK_PRODUCTS.filter((p) => p.department === "men");
  } else if (categorySlug === "women") {
    list = MOCK_PRODUCTS.filter((p) => p.department === "women");
  } else {
    list = MOCK_PRODUCTS.filter(
      (p) => p.category === categorySlug || p.tags.includes(categorySlug),
    );
  }

  if (gender === "men") {
    list = list.filter((p) => p.department === "men");
  } else if (gender === "women") {
    list = list.filter((p) => p.department === "women");
  }

  return list;
}

export function getProductsByCollection(slug: CollectionSlug): Product[] {
  if (slug === "new-arrivals") {
    return MOCK_PRODUCTS.filter((p) => p.newArrival);
  }
  if (slug === "bestsellers") {
    return MOCK_PRODUCTS.filter((p) => p.bestseller);
  }
  if (slug === "trending") {
    return MOCK_PRODUCTS.filter((p) => p.trending);
  }
  return MOCK_PRODUCTS.filter((p) => p.collections.includes(slug));
}

export function getProductsByColorFamily(family: ColorFamilySlug): Product[] {
  return MOCK_PRODUCTS.filter((p) => p.colorFamilies.includes(family));
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const sameDepartmentPool = MOCK_PRODUCTS.filter((p) => {
    if (p.id === product.id) return false;
    if (product.department === "men") {
      return p.department === "men" || p.department === "unisex";
    }
    if (product.department === "women") {
      return p.department === "women" || p.department === "unisex";
    }
    return true;
  });

  const sameCategory = sameDepartmentPool.filter(
    (p) => p.category === product.category,
  );
  const others = sameDepartmentPool.filter(
    (p) => !sameCategory.some((s) => s.id === p.id),
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function filterAndSortProducts(
  products: Product[],
  filters: ShopFilterState,
): Product[] {
  let result = [...products];

  if (filters.gender !== "all") {
    result = result.filter((p) => p.department === filters.gender);
  }

  if (filters.categories.length > 0) {
    result = result.filter((product) =>
      filters.categories.some((cat) => {
        if (cat === "men") return product.department === "men";
        if (cat === "women") return product.department === "women";
        return product.category === cat || product.tags.includes(cat);
      }),
    );
  }

  if (filters.colorFamily !== "all") {
    result = result.filter((p) =>
      p.colorFamilies.includes(filters.colorFamily as ColorFamilySlug),
    );
  }

  if (filters.sizes.length > 0) {
    result = result.filter((product) =>
      filters.sizes.some((size) => product.sizes.includes(size)),
    );
  }

  if (filters.colors.length > 0) {
    result = result.filter((product) =>
      filters.colors.some((colorName) =>
        product.colors.some(
          (c) => c.name.toLowerCase() === colorName.toLowerCase(),
        ),
      ),
    );
  }

  if (filters.inStockOnly) {
    result = result.filter((p) => p.stock > 0);
  }

  switch (filters.priceRange) {
    case "under-1500":
      result = result.filter((p) => p.price < 1500);
      break;
    case "1500-3000":
      result = result.filter((p) => p.price >= 1500 && p.price <= 3000);
      break;
    case "3000-5000":
      result = result.filter((p) => p.price > 3000 && p.price <= 5000);
      break;
    case "above-5000":
      result = result.filter((p) => p.price > 5000);
      break;
    default:
      break;
  }

  switch (filters.sort) {
    case "newest":
      result.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
      break;
    case "bestselling":
      result.sort((a, b) => b.reviewCount - a.reviewCount);
      break;
    case "price-asc":
      result.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      result.sort((a, b) => b.price - a.price);
      break;
    case "rating":
      result.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case "featured":
    default:
      result.sort((a, b) => Number(b.featured) - Number(a.featured));
      break;
  }

  return result;
}

export function searchProducts(query: string): Product[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const tokens = normalized.split(/\s+/).filter(Boolean);
  return MOCK_PRODUCTS.filter((product) => {
    const searchable = [
      product.name,
      product.subtitle,
      product.description,
      product.category,
      product.department,
      product.fabric,
      ...product.tags,
      ...product.colors.map((c) => c.name),
    ]
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => searchable.includes(token));
  });
}

export function getDiscountPercentage(
  price: number,
  originalPrice?: number,
): number | null {
  if (!originalPrice || originalPrice <= price) return null;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}
