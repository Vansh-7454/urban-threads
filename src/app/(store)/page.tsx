import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Headphones,
  Layers,
  Palette,
  RefreshCw,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import { fetchHomepageCatalog } from "@/lib/services/storefront";
import { getActiveStorefrontCampaigns } from "@/lib/services/campaigns";
import { listRecentFeaturedApprovedReviews } from "@/lib/services/reviews";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { formatINR } from "@/lib/utils";
import { HeroSection } from "@/components/home/hero-section";
import { PromotionalBanner } from "@/components/home/promotional-banner";
import { ShopTheSeason } from "@/components/home/shop-the-season";
import { ShopByColour } from "@/components/home/shop-by-colour";
import { ProductGrid } from "@/components/products/product-grid";
import { RecentlyViewed } from "@/components/products/recently-viewed";
import { NewsletterSection } from "@/components/home/newsletter-section";
import { Reveal } from "@/components/ui/reveal";
import { buttonClasses } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const QUICK_HIGHLIGHTS = [
  {
    label: "Trend Edits",
    href: "/collections/trending",
    icon: Sparkles,
    circleBg: "bg-[#FFD52E] text-[#242424]",
  },
  {
    label: "Colour Stories",
    href: "/shop",
    icon: Palette,
    circleBg: "bg-[#2399DC] text-white",
  },
  {
    label: "New Drops",
    href: "/collections/new-arrivals",
    icon: Shirt,
    circleBg: "bg-[#EF3D45] text-white",
  },
  {
    label: "Accessories",
    href: "/category/accessories",
    icon: ShoppingBag,
    circleBg: "bg-[#1677BB] text-white",
  },
  {
    label: "Layering",
    href: "/category/jackets",
    icon: Layers,
    circleBg: "bg-[#FFF5C7] text-[#242424] border border-[#FFD52E]",
  },
];

const SHOWROOM_CATEGORIES = [
  {
    name: "Men",
    href: "/category/men",
    image: "/images/categories/cat-men.jpg",
    cardClass: "border-[#B3C8A4] bg-[#EFF5EA] hover:border-[#556B2F]",
  },
  {
    name: "Women",
    href: "/category/women",
    image: "/images/categories/cat-women.jpg",
    cardClass: "border-[#E3ADA0] bg-[#FCF1EE] hover:border-[#B9624F]",
  },
  {
    name: "T-shirts",
    href: "/category/t-shirts",
    image: "/images/products/supima-tee-ivory.jpg",
    cardClass: "border-[#DFCFAF] bg-[#FAF6EE] hover:border-[#B39B70]",
  },
  {
    name: "Shirts",
    href: "/category/shirts",
    image: "/images/products/linen-shirt-sand.jpg",
    cardClass: "border-[#D7C3A1] bg-[#F8F3E9] hover:border-[#A68A5B]",
  },
  {
    name: "Hoodies",
    href: "/category/hoodies",
    image: "/images/products/terracotta-hoodie.jpg",
    cardClass: "border-[#E3A68D] bg-[#FBF0EA] hover:border-[#C2593F]",
  },
  {
    name: "Jeans",
    href: "/category/jeans",
    image: "/images/products/women-wide-jeans-ecru.jpg",
    cardClass: "border-[#DFB89D] bg-[#FAF2EC] hover:border-[#B87752]",
  },
  {
    name: "Dresses",
    href: "/category/dresses",
    image: "/images/products/women-midi-dress-burgundy.jpg",
    cardClass: "border-[#D59AA6] bg-[#FAEEF0] hover:border-[#722F37]",
  },
  {
    name: "Tops",
    href: "/category/tops",
    image: "/images/products/women-ribbed-top-ivory.jpg",
    cardClass: "border-[#B8CDE2] bg-[#F2F7FC] hover:border-[#547EA8]",
  },
  {
    name: "Jackets",
    href: "/category/jackets",
    image: "/images/products/women-cropped-jacket-sand.jpg",
    cardClass: "border-[#D6C29F] bg-[#F8F3EA] hover:border-[#A4885A]",
  },
  {
    name: "Accessories",
    href: "/category/accessories",
    image: "/images/products/canvas-tote-sand.jpg",
    cardClass: "border-[#D7B692] bg-[#F8F2EA] hover:border-[#9E6B3B]",
  },
];

const DEMO_REVIEWS = [
  {
    id: "rev-1",
    name: "Rohan Mehta",
    city: "Mumbai",
    rating: 5,
    product: "Alibaug Pure Linen Shirt",
    quote:
      "Breathable enough for humid afternoons and holds an effortless drape right out of the wash.",
  },
  {
    id: "rev-2",
    name: "Priya Nair",
    city: "Bengaluru",
    rating: 5,
    product: "Udaipur Linen-Blend Midi Dress",
    quote:
      "Rich colour saturation and ultra-comfortable cotton voile lining that lasts through busy days.",
  },
  {
    id: "rev-3",
    name: "Kabir Malhotra",
    city: "New Delhi",
    rating: 5,
    product: "Indigo 01 Straight Selvedge Jeans",
    quote:
      "Authentic 13.5 oz Gujarat shuttle-loom denim with crisp straight-leg proportions and solid brass hardware.",
  },
];

export default async function StoreHomePage() {
  const [
    {
      data: {
        allProducts,
        bestsellers,
        newArrivals,
        trendingProducts,
        mensProducts,
        womensProducts,
      },
      error,
    },
    liveReviews,
    homeCampaigns,
    settings,
  ] = await Promise.all([
    fetchHomepageCatalog(),
    listRecentFeaturedApprovedReviews(3),
    getActiveStorefrontCampaigns("HOMEPAGE_BANNER"),
    getStoreSettings(),
  ]);

  const isDev = process.env.NODE_ENV === "development";
  const featuredCampaign = homeCampaigns[0] ?? null;
  const justDropped = (newArrivals.length > 0 ? newArrivals : allProducts).slice(0, 4);

  return (
    <div className="bg-white text-[#242424]">
      {/* 1. Vibrant Sky Blue Asymmetric Fashion Hero */}
      <HeroSection />

      {error ? (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#EF3D45]/30 bg-[#FCE7E8] px-4 py-3 text-sm text-[#242424]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF3D45]" />
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      {/* 2. Quick Category Highlights + Bold Vibrant Red Promotional Feature Card */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* 5 Circular Category Badges (centered wrap on mobile, 5-up on tablet+) */}
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-4 sm:grid sm:grid-cols-5 sm:gap-4 lg:col-span-7">
            {QUICK_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex flex-col items-center text-center"
                >
                  <span
                    className={`flex h-16 w-16 items-center justify-center rounded-full shadow-sm transition-transform duration-200 group-hover:-translate-y-1 group-hover:shadow-md ${item.circleBg}`}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className="mt-2.5 text-[11px] font-extrabold tracking-wide text-[#242424] uppercase group-hover:text-[#1677BB]">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Vibrant Red Splash Feature Card (Strictly real DB campaign OR real store shipping tier) */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[26px] bg-[#EF3D45] px-6 py-6 text-white shadow-lg">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full bg-[#FFD52E] opacity-90"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 bottom-3 h-4 w-4 rounded-full bg-white/40"
              />

              <div className="relative z-10 pr-8">
                <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#FFF5C7] uppercase">
                  {featuredCampaign ? featuredCampaign.badgeText : "Store Perk · Active"}
                </p>
                <h2 className="mt-1 text-2xl leading-tight font-extrabold sm:text-3xl">
                  {featuredCampaign
                    ? featuredCampaign.discountHighlight || featuredCampaign.title
                    : settings.freeShippingThreshold > 0
                      ? `Free Shipping Above ${formatINR(settings.freeShippingThreshold)}`
                      : "Fresh Drops Ready to Ship"}
                </h2>
                <p className="mt-1.5 text-xs font-medium text-[#FCE7E8]">
                  {featuredCampaign
                    ? featuredCampaign.subtitle
                    : "Pure Indian cottons & breathable linens delivered pan-India."}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={featuredCampaign ? featuredCampaign.ctaHref : "/shop"}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-extrabold text-[#242424] uppercase shadow-xs transition-colors hover:bg-[#FFD52E]"
                  >
                    <span>
                      {featuredCampaign ? featuredCampaign.ctaLabel : "Explore Store"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#EF3D45]" />
                  </Link>
                  {featuredCampaign?.linkedCouponCode ? (
                    <span className="rounded-lg border border-white/40 bg-white/15 px-3 py-1 font-mono text-xs font-bold text-white">
                      CODE: {featuredCampaign.linkedCouponCode}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PromotionalBanner campaigns={homeCampaigns} />

      {/* 3. Shop the Season Interactive Carousel */}
      <ShopTheSeason />

      {/* 4. Dual Editorial Showcase: Outfit Inspiration & Fashion Journal */}
      <section
        id="outfit-inspiration"
        aria-label="Outfit Inspiration and Fashion Journal"
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Outfit Inspiration */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#DCEEF9] bg-[#E8F5FC]/70 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="relative z-10 sm:w-1/2 sm:pr-4">
              <p className="font-script text-4xl font-bold text-[#1677BB] sm:text-5xl">
                Outfit Inspiration
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-[#525252]">
                Coordinated colour-block pairings styled from our Indian cotton
                shirts, pleated denim, and everyday accessories.
              </p>
              <Link
                href="/shop?sort=newest"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FFD52E] px-5 py-2.5 text-xs font-extrabold tracking-wide text-[#242424] uppercase shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#f2c300]"
              >
                <span>Get Inspired</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="relative mt-6 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white shadow-sm sm:mt-0 sm:w-1/2">
              <Image
                src="/images/redesign/outfit-inspiration-flatlay.jpg"
                alt="Coordinated Urban Threads bright blue, yellow, red, and crisp white outfit inspiration flatlay"
                fill
                quality={95}
                unoptimized={isDev}
                sizes="(max-width: 1024px) 92vw, 25vw"
                className="object-cover contrast-[1.03] transition-transform duration-500 group-hover:scale-105"
              />
            </div>
          </article>

          {/* Fashion Journal */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#F3D2D5] bg-[#FCE7E8]/55 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="relative z-10 sm:w-1/2 sm:pr-4">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-widest text-[#EF3D45] uppercase">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Editorial Notes</span>
              </div>
              <p className="font-script mt-1 text-4xl font-bold text-[#EF3D45] sm:text-5xl">
                Fashion Journal
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#525252]">
                Behind our textile mills, breathable summer weaves, and capsule
                wardrobe stories crafted in Mumbai.
              </p>
              <Link
                href="/#brand-story"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#EF3D45] px-5 py-2.5 text-xs font-extrabold tracking-wide text-white uppercase shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#d92b33]"
              >
                <span>Explore Stories</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="relative mt-6 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white shadow-sm sm:mt-0 sm:w-1/2">
              <Image
                src="/images/redesign/fashion-journal-editorial.jpg"
                alt="Indian model reading fashion lookbook in red wide-leg trousers on bright yellow chair"
                fill
                unoptimized={isDev}
                sizes="(max-width: 1024px) 92vw, 25vw"
                className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
              />
            </div>
          </article>
        </div>
      </section>

      {/* 5. Balanced Dual Spotlight: Sky Blue Just Dropped (3-card row) & Sunshine Yellow Limited Edition */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Sky Blue Just Dropped Block */}
          <div className="flex flex-col justify-between rounded-[28px] bg-[#2399DC] p-6 text-white shadow-md sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-script text-4xl font-bold text-white sm:text-[2.75rem]">
                  Just Dropped
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#E8F5FC]">
                  Fresh silhouettes live in the catalog.
                </p>
              </div>
              <Link
                href="/collections/new-arrivals"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[11px] font-extrabold tracking-wider text-white uppercase backdrop-blur-xs transition-colors hover:bg-white hover:text-[#1677BB]"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {justDropped.slice(0, 3).map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  className="group relative flex flex-col overflow-hidden rounded-[20px] border-2 border-white/85 bg-white p-2 text-[#242424] shadow-sm transition-transform hover:-translate-y-1 hover:shadow-lg"
                >
                  <span className="absolute top-3 left-3 z-10 rounded-full bg-[#EF3D45] px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-white uppercase shadow-xs">
                    New
                  </span>
                  <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[#E8F5FC] ring-1 ring-[#DCEEF9]">
                    <Image
                      src={product.images[0]?.url ?? "/images/products/supima-tee-ivory.jpg"}
                      alt={product.name}
                      fill
                      unoptimized={isDev}
                      sizes="(max-width: 640px) 80vw, 15vw"
                      className="object-cover object-top brightness-[1.02] saturate-[1.06] transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-2 px-0.5">
                    <h3 className="line-clamp-1 text-xs font-extrabold text-[#242424] group-hover:text-[#1677BB]">
                      {product.name}
                    </h3>
                    <span className="mt-1 inline-block rounded-full bg-[#E8F5FC] px-2 py-0.5 text-[10px] font-extrabold text-[#1677BB]">
                      {formatINR(product.price)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Sunshine Yellow Limited Edition Feature Card (Side-by-Side balanced height) */}
          <div className="grid grid-cols-1 items-center gap-5 overflow-hidden rounded-[28px] bg-[#FFD52E] p-6 text-[#242424] shadow-md sm:grid-cols-12 sm:p-7 lg:col-span-6">
            <div className="sm:col-span-6">
              <span className="inline-flex rounded-full bg-[#242424] px-3 py-1 text-[10px] font-extrabold tracking-widest text-[#FFD52E] uppercase">
                Capsule Highlight
              </span>
              <h2 className="font-script mt-3 text-4xl font-bold text-[#242424] sm:text-[2.75rem]">
                Limited Edition
              </h2>
              <p className="mt-2 text-sm leading-relaxed font-medium text-[#242424]/85">
                Small-batch statement fabrics, crimson accents, and collectible
                tailoring made in measured runs.
              </p>

              <Link
                href="/collections/streetwear"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold tracking-wide text-[#242424] uppercase shadow-sm transition-colors hover:bg-[#242424] hover:text-white"
              >
                <span>Discover Now</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#EF3D45]" />
              </Link>
            </div>

            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border-4 border-white/85 bg-white shadow-md sm:col-span-6">
              <Image
                src="/images/redesign/limited-edition-statement.jpg"
                alt="Limited edition crimson leather structured handbag on sky blue studio podium"
                fill
                quality={95}
                unoptimized={isDev}
                sizes="(max-width: 1024px) 80vw, 24vw"
                className="object-cover contrast-[1.03]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Shop by Category (10 Real Departments) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-[#1677BB] uppercase">
              Departments
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1677BB] hover:underline"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {SHOWROOM_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className={`group block overflow-hidden rounded-2xl border-2 p-2 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md ${cat.cardClass}`}
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-white">
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  quality={95}
                  unoptimized={isDev}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                  className="object-cover object-top contrast-[1.03] saturate-[1.04] transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <p className="py-2.5 text-center text-sm font-extrabold text-[#242424] group-hover:text-[#1677BB]">
                {cat.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. Bestsellers */}
      <section className="border-t border-[#DCEEF9] bg-[#F6FAFD]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <Reveal>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.14em] text-[#EF3D45] uppercase">
                  Most Loved
                </p>
                <h2 className="mt-1 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
                  Bestselling Signatures
                </h2>
              </div>
              <Link
                href="/shop?sort=bestselling"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1677BB] hover:underline"
              >
                Shop Bestsellers
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <ProductGrid products={bestsellers} columns={4} className="mt-8" />
        </div>
      </section>

      {/* 8. Interactive Colour Palette Filter */}
      <ShopByColour products={allProducts} />

      {/* 9. Men's & Women's Collections (Multi-Colour Editorial Bands) */}
      <section className="bg-[#FFF5C7]/45">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#2399DC] px-3 py-1 text-[10px] font-extrabold tracking-[0.14em] text-white uppercase">
                  Menswear Edit
                </span>
                <h2 className="mt-2 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
                  Men&apos;s Collection
                </h2>
              </div>
              <Link
                href="/category/men"
                className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#1677BB] shadow-2xs hover:bg-[#2399DC] hover:text-white"
              >
                Shop All Men
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>
          <ProductGrid products={mensProducts} columns={4} className="mt-8" />
        </div>
      </section>

      <section className="border-t border-[#FAC1C4]/45 bg-[#FCE7E8]/45">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#EF3D45] px-3 py-1 text-[10px] font-extrabold tracking-[0.14em] text-white uppercase">
                  Womenswear Edit
                </span>
                <h2 className="mt-2 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
                  Women&apos;s Collection
                </h2>
              </div>
              <Link
                href="/category/women"
                className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#EF3D45] shadow-2xs hover:bg-[#EF3D45] hover:text-white"
              >
                Shop All Women
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>
          <ProductGrid products={womensProducts} columns={4} className="mt-8" />
        </div>
      </section>

      {/* 10. Trending */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <Reveal>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] text-[#1677BB] uppercase">
                In Demand
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
                Trending Now
              </h2>
            </div>
            <Link
              href="/collections/trending"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1677BB] hover:underline"
            >
              View All Trending
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
        <ProductGrid products={trendingProducts} columns={4} className="mt-8" />
      </section>

      {/* 11. Brand Story (Bold Deep Blue Editorial Feature) */}
      <section
        id="brand-story"
        className="bg-gradient-to-br from-[#1677BB] via-[#1B86C9] to-[#2399DC] text-white"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <Reveal className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border-4 border-[#FFD52E] bg-white shadow-xl">
              <Image
                src="/images/banners/showroom-story.jpg"
                alt="Urban Threads Indian fashion studio"
                fill
                unoptimized={isDev}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-6 lg:pl-6">
            <span className="inline-block rounded-full bg-[#EF3D45] px-3.5 py-1 text-[11px] font-extrabold tracking-[0.14em] text-white uppercase shadow-xs">
              Style Beyond Ordinary
            </span>
            <h2 className="mt-3 font-serif text-3xl leading-tight font-bold text-white sm:text-5xl">
              Expressive design,{" "}
              <span className="font-script font-bold text-[#FFD52E]">
                enduring Indian textiles.
              </span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#E8F5FC] sm:text-base">
              Designed in Mumbai and woven across heritage mills in Tiruppur,
              Gujarat, and Bengaluru, Urban Threads brings together breathable
              pure flax linen, long-staple Supima cotton, and vibrant joyful
              silhouettes built for everyday confidence.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className={buttonClasses({ variant: "sunshine", size: "lg" })}
              >
                Explore Full Store
              </Link>
              <Link
                href="/support"
                className="inline-flex items-center justify-center rounded-full border-2 border-white/60 bg-white/15 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-white hover:text-[#1677BB]"
              >
                Ask Our Stylists
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 12. Customer Impressions */}
      <section className="border-t border-[#DCEEF9] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] text-[#1677BB] uppercase">
                Client Impressions
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
                From Our Community
              </h2>
            </div>
            <p className="text-xs font-medium text-[#525252]">
              {liveReviews.length > 0
                ? "Verified customer feedback approved by the URBAN THREADS studio."
                : "Leave a verified review on any product page after your order arrives."}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {liveReviews.length > 0
              ? liveReviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCEEF9] bg-[#F8FBFE] p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-[#FFD52E]">
                        {Array.from({ length: review.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-4 w-4 fill-current"
                            aria-hidden
                          />
                        ))}
                      </div>
                      {review.isVerifiedPurchase ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5FC] px-2.5 py-0.5 text-[10px] font-bold text-[#1677BB]">
                          <BadgeCheck className="h-3 w-3" />
                          <span>Verified</span>
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-2.5 font-serif text-lg font-bold text-[#242424]">
                      {review.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#DCEEF9] pt-3.5 text-xs">
                    <p className="font-bold text-[#242424]">
                      {review.customerName}
                    </p>
                    <Link
                      href={`/product/${review.productSlug}`}
                      className="mt-0.5 inline-block font-semibold text-[#1677BB] hover:underline"
                    >
                      Piece: {review.productName}
                    </Link>
                  </div>
                </article>
              ))
              : DEMO_REVIEWS.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCEEF9] bg-[#F8FBFE] p-6"
                >
                  <div>
                    <div className="flex items-center gap-0.5 text-[#FFD52E]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="h-4 w-4 fill-current"
                          aria-hidden
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                      &ldquo;{review.quote}&rdquo;
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#DCEEF9] pt-3.5 text-xs">
                    <p className="font-bold text-[#242424]">
                      {review.name} · {review.city}
                    </p>
                    <p className="mt-0.5 font-medium text-[#525252]">
                      Piece: {review.product}
                    </p>
                  </div>
                </article>
              ))}
          </div>
        </div>
      </section>

      {/* Recently Viewed + Personalized Recommendations */}
      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <RecentlyViewed />
      </div>

      {/* 13. Shopping Benefits Bar (Vibrant Colourful Icon Tiles) */}
      <section
        aria-label="Store Benefits"
        className="border-t border-[#DCEEF9] bg-gradient-to-r from-[#E8F5FC]/70 via-[#FFF5C7]/45 to-[#FCE7E8]/60"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-9 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-center gap-3.5 rounded-2xl border-2 border-[#BDE3FA] bg-white p-4 shadow-xs">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2399DC] text-white shadow-xs">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#242424] uppercase">
                Free Shipping
              </p>
              <p className="text-xs text-[#525252]">
                On orders over {formatINR(settings.freeShippingThreshold)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border-2 border-[#FFE373] bg-white p-4 shadow-xs">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFD52E] text-[#242424] shadow-xs">
              <RefreshCw className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#242424] uppercase">
                Easy Returns
              </p>
              <p className="text-xs text-[#525252]">
                Hassle-free 7-day return &amp; exchange flow
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border-2 border-[#FAC1C4] bg-white p-4 shadow-xs">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EF3D45] text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#242424] uppercase">
                Verified Checkout
              </p>
              <p className="text-xs text-[#525252]">
                Cash on Delivery available pan-India
              </p>
            </div>
          </div>

          <Link
            href="/support"
            className="flex items-center gap-3.5 rounded-2xl border-2 border-[#A7F3D0] bg-white p-4 shadow-xs transition-transform hover:-translate-y-0.5 hover:border-[#10B981]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-xs">
              <Headphones className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#242424] uppercase">
                Customer Care
              </p>
              <p className="text-xs text-[#525252]">
                Dedicated order &amp; sizing assistance
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* 14. Newsletter Banner */}
      <NewsletterSection />
    </div>
  );
}
