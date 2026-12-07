"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck, ShoppingBag } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { formatINR } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import type { SerializedStoreSettings } from "@/types/admin";
import type { SerializedCategory, SerializedProduct } from "@/types/catalog";
import type { SerializedStore } from "@/types/saas";

interface TenantStorefrontClientProps {
  store: SerializedStore;
  settings: SerializedStoreSettings;
  categories: SerializedCategory[];
  products: SerializedProduct[];
}

export function TenantStorefrontClient({
  store,
  settings,
  categories,
  products,
}: TenantStorefrontClientProps) {
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const primaryColor = settings.primaryColor || store.branding.primaryColor || "#2399DC";
  const accentColor = settings.accentColor || store.branding.accentColor || "#FFD52E";

  const themeVars = {
    "--ut-tenant-primary": primaryColor,
    "--ut-tenant-accent": accentColor,
  } as CSSProperties;

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "all") return products;
    return products.filter(
      (p) =>
        p.categorySlug === selectedCategory ||
        p.tags.includes(selectedCategory),
    );
  }, [products, selectedCategory]);

  async function handleQuickAdd(prod: SerializedProduct) {
    if (!user) {
      setFeedback("Please sign in on /login to add garments to your store bag.");
      return;
    }
    setAddingId(prod.id);
    setFeedback(null);
    try {
      const size = prod.sizes[0] ?? "M";
      const color = prod.colors[0]?.name ?? "Classic";
      const res = await fetch(
        `/api/cart?store=${encodeURIComponent(store.slug)}`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: prod.id,
            productSlug: prod.slug,
            selectedSize: size,
            selectedColor: color,
            quantity: 1,
            store: store.slug,
          }),
        },
      );
      if (res.ok) {
        setFeedback(`Added "${prod.name}" (${size}) to your ${store.name} bag.`);
      } else {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setFeedback(json?.error?.message ?? "Unable to add item.");
      }
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div style={themeVars} className="flex min-h-screen flex-col bg-[#FFFBF6]">
      <Header announcementText={settings.announcementText} />

      <main className="flex-1">
        {/* Tenant Branded Hero */}
        <section
          className="px-4 py-12 text-ivory sm:px-6 lg:px-8"
          style={{
            background: `linear-gradient(135deg, var(--ut-tenant-primary) 0%, #302A30 100%)`,
          }}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="flex items-center gap-3">
                {settings.logoUrl ? (
                  <Image
                    src={settings.logoUrl}
                    alt={`${store.name} logo`}
                    width={48}
                    height={48}
                    unoptimized
                    className="h-12 w-12 rounded-2xl border border-white/25 bg-white object-cover p-1"
                  />
                ) : null}
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-ivory uppercase"
                  style={{ backgroundColor: accentColor }}
                >
                  {store.status === "ACTIVE" ? "Verified Partner Atelier" : "Store Preview"}
                </span>
              </div>
              <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
                {settings.storeName}
              </h1>
              <p className="text-sm text-ivory/85 sm:text-base">
                {settings.tagline}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 text-xs text-ivory/90 backdrop-blur-sm">
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5" />
                <span>{settings.contactEmail}</span>
              </p>
              {settings.contactPhone ? (
                <p className="mt-1.5 flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5" />
                  <span>{settings.contactPhone}</span>
                </p>
              ) : null}
              {settings.storeAddress ? (
                <p className="mt-1.5 flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{settings.storeAddress}</span>
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {/* Category Filter Tabs + Catalog */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-blush/50 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedCategory === "all"
                    ? "text-ivory"
                    : "border border-blush/70 bg-white text-charcoal"
                }`}
                style={
                  selectedCategory === "all"
                    ? { backgroundColor: primaryColor }
                    : undefined
                }
              >
                All Pieces ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                    selectedCategory === cat.slug
                      ? "text-ivory"
                      : "border border-blush/70 bg-white text-charcoal"
                  }`}
                  style={
                    selectedCategory === cat.slug
                      ? { backgroundColor: primaryColor }
                      : undefined
                  }
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 rounded-full border border-blush/75 bg-white px-4 py-1.5 text-xs font-semibold text-aubergine hover:border-plum"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>View Cart</span>
            </Link>
          </div>

          {feedback ? (
            <div className="mt-4 rounded-2xl border border-blush/75 bg-peach/45 px-4 py-3 text-xs font-medium text-aubergine">
              {feedback}
            </div>
          ) : null}

          {filteredProducts.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-blush/60 bg-ivory p-10 text-center">
              <p className="font-serif text-xl font-semibold text-aubergine">
                Collection Coming Soon
              </p>
              <p className="mt-1 text-sm text-charcoal/70">
                No active garments have been published in this category yet.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-peach/30">
                    <Image
                      src={product.thumbnail || product.images[0]?.url || "/images/banners/hero-showroom-rack.jpg"}
                      alt={product.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal/60">
                        {product.categorySlug}
                      </p>
                      <h2 className="mt-1 font-serif text-lg font-semibold text-aubergine">
                        {product.name}
                      </h2>
                      <p className="mt-1 text-sm font-semibold text-aubergine">
                        {formatINR(product.price)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={addingId === product.id || product.stock < 1}
                      onClick={() => void handleQuickAdd(product)}
                      className="mt-4 w-full rounded-full py-2 text-xs font-semibold text-ivory transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {product.stock < 1
                        ? "Out of Stock"
                        : addingId === product.id
                          ? "Adding..."
                          : "Add to Bag"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Published Store Policies */}
        <section className="border-t border-blush/50 bg-ivory px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: accentColor }} />
              <h2 className="font-serif text-2xl font-semibold text-aubergine">
                Store Policies · {settings.storeName}
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-blush/55 bg-white p-4 text-xs">
                <p className="font-semibold text-aubergine uppercase">Return Policy</p>
                <p className="mt-1.5 leading-relaxed text-charcoal/75">
                  {settings.returnPolicy || "Not published yet."}
                </p>
              </div>
              <div className="rounded-2xl border border-blush/55 bg-white p-4 text-xs">
                <p className="font-semibold text-aubergine uppercase">Shipping Policy</p>
                <p className="mt-1.5 leading-relaxed text-charcoal/75">
                  {settings.shippingPolicy || "Not published yet."}
                </p>
              </div>
              <div className="rounded-2xl border border-blush/55 bg-white p-4 text-xs">
                <p className="font-semibold text-aubergine uppercase">Privacy Policy</p>
                <p className="mt-1.5 leading-relaxed text-charcoal/75">
                  {settings.privacyPolicy || "Not published yet."}
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer
        contactEmail={settings.contactEmail}
        contactPhone={settings.contactPhone}
        storeAddress={settings.storeAddress}
      />
    </div>
  );
}
