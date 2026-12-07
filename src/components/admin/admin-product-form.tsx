"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AdminImageField } from "@/components/admin/admin-image-picker";
import { Button } from "@/components/ui/button";
import type { AdminCategoryItem } from "@/lib/services/categories";
import { cn, slugify } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type {
  ProductImageRecord,
  ProductVariantRecord,
  SerializedProduct,
} from "@/types/catalog";

const PRESET_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "28",
  "30",
  "32",
  "34",
  "36",
  "One Size",
];

const TAG_OPTIONS = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "everyday-essentials", label: "Everyday Essentials" },
  { value: "workwear", label: "Workwear" },
  { value: "weekend-collection", label: "Weekend Collection" },
  { value: "streetwear", label: "Streetwear" },
  { value: "casual-comfort", label: "Casual Comfort" },
  { value: "travel-collection", label: "Travel Collection" },
];

interface AdminProductFormProps {
  mode: "create" | "edit";
  categories: AdminCategoryItem[];
  initialProduct?: SerializedProduct;
}

function suggestSkuFromName(productName: string): string {
  const token = slugify(productName).replace(/-/g, "").slice(0, 8).toUpperCase();
  return `UT-${token || "PIECE"}`;
}

export function AdminProductForm({
  mode,
  categories,
  initialProduct,
}: AdminProductFormProps) {
  const router = useRouter();

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialProduct));
  const [sku, setSku] = useState(initialProduct?.sku ?? "");
  const [skuTouched, setSkuTouched] = useState(Boolean(initialProduct));
  const [showAdvancedCodes, setShowAdvancedCodes] = useState(false);

  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories[0]?.id ?? "",
  );
  const [shortDescription, setShortDescription] = useState(
    initialProduct?.shortDescription ?? "",
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? "",
  );
  const [material, setMaterial] = useState(
    initialProduct?.material ?? "100% Combed Organic Cotton",
  );
  const [fit, setFit] = useState(
    initialProduct?.fit ?? "Modern tailored relaxed fit",
  );
  const [price, setPrice] = useState(
    initialProduct ? String(initialProduct.price) : "",
  );
  const [compareAtPrice, setCompareAtPrice] = useState(
    initialProduct?.compareAtPrice ? String(initialProduct.compareAtPrice) : "",
  );
  const [stock, setStock] = useState(
    initialProduct ? String(initialProduct.stock) : "25",
  );

  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.isFeatured ?? false,
  );
  const [isNewArrival, setIsNewArrival] = useState(
    initialProduct?.isNewArrival ?? true,
  );

  const [tags, setTags] = useState<string[]>(
    initialProduct?.tags ?? ["everyday-essentials"],
  );
  const [sizes, setSizes] = useState<string[]>(
    initialProduct?.sizes ?? ["S", "M", "L", "XL"],
  );
  const [customSize, setCustomSize] = useState("");

  const [colors, setColors] = useState<Array<{ name: string; hex: string }>>(
    initialProduct?.colors.map((c) => ({ name: c.name, hex: c.hex })) ?? [
      { name: "Ivory", hex: "#FFF8EF" },
    ],
  );

  const [images, setImages] = useState<ProductImageRecord[]>(
    initialProduct?.images && initialProduct.images.length > 0
      ? initialProduct.images
      : [{ url: "", alt: "" }],
  );

  const [variants, setVariants] = useState<ProductVariantRecord[]>(
    initialProduct?.variants ?? [],
  );
  const [showVariantsSection, setShowVariantsSection] = useState(
    (initialProduct?.variants?.length ?? 0) > 0,
  );

  const [careText, setCareText] = useState(
    (
      initialProduct?.care ?? [
        "Machine wash cold with similar colours",
        "Dry in shade",
      ]
    ).join("\n"),
  );
  const [detailsText, setDetailsText] = useState(
    (initialProduct?.details ?? ["Responsibly crafted in India"]).join("\n"),
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const computedVariantTotalStock = variants.reduce(
    (sum, v) => sum + (Number.isFinite(v.stock) ? Math.max(0, v.stock) : 0),
    0,
  );

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
    if (!skuTouched) {
      setSku(suggestSkuFromName(value));
    }
  }

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function toggleSize(size: string) {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
    );
  }

  function handleAddCustomSize() {
    const trimmed = customSize.trim().toUpperCase();
    if (!trimmed) return;
    if (!sizes.includes(trimmed)) {
      setSizes((prev) => [...prev, trimmed]);
    }
    setCustomSize("");
  }

  function handleGenerateVariantsMatrix() {
    const cleanSku = (
      sku.trim() || suggestSkuFromName(name)
    ).toUpperCase();
    const validColors = colors.filter((c) => c.name.trim().length > 0);
    if (sizes.length === 0 || validColors.length === 0) return;

    const existingByKey = new Map<string, ProductVariantRecord>(
      variants.map((v) => [`${v.color.toLowerCase()}::${v.size}`, v]),
    );

    const next: ProductVariantRecord[] = [];
    for (const c of validColors) {
      const colorCode =
        slugify(c.name).replace(/-/g, "").slice(0, 4).toUpperCase() || "CLR";
      for (const sz of sizes) {
        const key = `${c.name.trim().toLowerCase()}::${sz}`;
        const prev = existingByKey.get(key);
        next.push({
          sku: prev?.sku ?? `${cleanSku}-${colorCode}-${sz.toUpperCase()}`,
          color: c.name.trim(),
          size: sz,
          stock: prev?.stock ?? 10,
        });
      }
    }
    setVariants(next);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMsg(null);

    const parsedPrice = Number(price);
    const parsedCompareAt = compareAtPrice.trim()
      ? Number(compareAtPrice)
      : null;

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg("Enter a valid selling price in ₹.");
      return;
    }

    if (
      parsedCompareAt !== null &&
      (!Number.isFinite(parsedCompareAt) || parsedCompareAt <= parsedPrice)
    ) {
      setErrorMsg(
        "Original MRP must be empty or higher than the selling price.",
      );
      return;
    }

    if (!categoryId) {
      setErrorMsg("Please select a category.");
      return;
    }

    const preparedImages = images
      .map((img, index) => ({
        url: img.url.trim(),
        alt: (img.alt.trim() || `${name.trim()} photo ${index + 1}`).slice(
          0,
          200,
        ),
        isPrimary: index === 0,
      }))
      .filter((img) => img.url.length > 0);

    if (preparedImages.length === 0) {
      setErrorMsg("Please upload or choose at least one product photo.");
      return;
    }

    const preparedColors = colors
      .map((c) => ({ name: c.name.trim(), hex: c.hex.trim() }))
      .filter((c) => c.name.length > 0);

    if (preparedColors.length === 0 || sizes.length === 0) {
      setErrorMsg("Select at least one size and one colour.");
      return;
    }

    const finalStock =
      variants.length > 0
        ? computedVariantTotalStock
        : Math.max(0, Math.floor(Number(stock) || 0));

    const resolvedSlug = slugify(slug || name);
    const resolvedSku = (sku.trim() || suggestSkuFromName(name)).toUpperCase();

    const payload = {
      name: name.trim(),
      slug: resolvedSlug,
      sku: resolvedSku,
      categoryId,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      material: material.trim(),
      fit: fit.trim() || undefined,
      price: parsedPrice,
      compareAtPrice: parsedCompareAt,
      images: preparedImages,
      thumbnail: preparedImages[0]?.url,
      sizes,
      colors: preparedColors,
      tags,
      care: careText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      details: detailsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured,
      isNewArrival,
      isActive,
      stock: finalStock,
      variants:
        variants.length > 0
          ? variants.map((v) => ({
              sku: v.sku.trim().toUpperCase(),
              size: v.size.trim(),
              color: v.color.trim(),
              stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
            }))
          : [],
    };

    setSubmitting(true);
    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/products"
          : `/api/admin/products/${initialProduct?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as ApiResponse<{
        product: SerializedProduct;
      }>;

      if (!res.ok || !json.success) {
        setErrorMsg(
          !json.success ? json.error.message : "Failed to save product.",
        );
        return;
      }

      router.push("/admin/products");
      router.refresh();
    } catch {
      setErrorMsg("Network error while saving product.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-plum hover:text-aubergine"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Products</span>
          </Link>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            {mode === "create"
              ? "Add New Product"
              : `Edit ${initialProduct?.name}`}
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Changes saved here publish directly to your online store.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="rounded-full border border-blush/80 bg-ivory px-5 py-2.5 text-sm font-medium text-charcoal hover:border-plum"
          >
            Cancel
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : mode === "create" ? (
              "Publish Product"
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-2xl border border-error/40 bg-error/10 px-5 py-3.5 text-sm text-error"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left Main Column */}
        <div className="space-y-7 lg:col-span-8">
          {/* Basic Info */}
          <section className="space-y-5 overflow-hidden rounded-3xl border border-[#DCEEF9] border-t-4 border-t-[#2399DC] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="font-serif text-2xl font-bold text-[#18181B]">
              Basic Information
            </h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Product Name *
              </span>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Alibaug Pure Linen Shirt"
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Short Tagline *
              </span>
              <input
                type="text"
                required
                minLength={4}
                maxLength={240}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="e.g. Breathable pure flax linen shirt in coastal sand"
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Description *
              </span>
              <textarea
                required
                minLength={10}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe fabric feel, silhouette, and occasion..."
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-charcoal/80">
                  Fabric *
                </span>
                <input
                  type="text"
                  required
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-charcoal/80">
                  Fit Style
                </span>
                <input
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
                />
              </label>
            </div>

            {/* Optional Auto-generated SKU & Web Link */}
            <div className="border-t border-blush/45 pt-4">
              <button
                type="button"
                onClick={() => setShowAdvancedCodes((p) => !p)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-plum hover:text-aubergine cursor-pointer"
              >
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    showAdvancedCodes && "rotate-180",
                  )}
                />
                <span>
                  Product Code (SKU) &amp; Web Link —{" "}
                  <span className="text-charcoal/65">
                    {sku || "Auto-generated"}
                  </span>
                </span>
              </button>

              {showAdvancedCodes ? (
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-blush/55 bg-white p-4 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-charcoal/75">
                      Product Code (SKU)
                    </span>
                    <input
                      type="text"
                      minLength={3}
                      value={sku}
                      onChange={(e) => {
                        setSkuTouched(true);
                        setSku(e.target.value.toUpperCase());
                      }}
                      placeholder="UT-SHIRT"
                      className="w-full rounded-xl border border-blush/80 px-3 py-2 font-mono text-xs uppercase text-charcoal focus:border-plum focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-charcoal/75">
                      Web Address Slug
                    </span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(e.target.value);
                      }}
                      placeholder="alibaug-pure-linen-shirt"
                      className="w-full rounded-xl border border-blush/80 px-3 py-2 font-mono text-xs text-charcoal focus:border-plum focus:outline-none"
                    />
                  </label>
                </div>
              ) : null}
            </div>
          </section>

          {/* Product Photos — Direct Upload & Studio Library */}
          <section className="space-y-5 overflow-hidden rounded-3xl border border-[#FFE373]/80 border-t-4 border-t-[#FFD52E] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#18181B]">
                  Product Photos
                </h2>
                <p className="text-xs text-charcoal/65">
                  Upload photos directly from your device or choose from your
                  library. First photo is the main cover.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setImages((prev) => [...prev, { url: "", alt: "" }])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another Photo</span>
              </Button>
            </div>

            <div className="space-y-4">
              {images.map((img, index) => (
                <div
                  key={index}
                  className="space-y-2 rounded-2xl border border-blush/55 bg-peach/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-aubergine">
                      {index === 0
                        ? "Main Cover Photo *"
                        : `Additional Photo ${index + 1}`}
                    </span>
                    {images.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) =>
                            prev.filter((_, i) => i !== index),
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-error hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    ) : null}
                  </div>

                  <AdminImageField
                    folder="products"
                    required={index === 0}
                    value={img.url}
                    onChange={(nextUrl) =>
                      setImages((prev) =>
                        prev.map((item, i) =>
                          i === index ? { ...item, url: nextUrl } : item,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Sizes & Colours */}
          <section className="space-y-6 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
            <h2 className="font-serif text-2xl font-semibold text-aubergine">
              Sizes &amp; Colours
            </h2>

            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-charcoal/80">
                Available Sizes *
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_SIZES.map((sz) => {
                  const active = sizes.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleSize(sz)}
                      className={cn(
                        "rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-aubergine bg-aubergine text-ivory"
                          : "border-blush/80 bg-white text-charcoal hover:border-plum",
                      )}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customSize}
                  onChange={(e) => setCustomSize(e.target.value)}
                  placeholder="Other size (e.g. 38)"
                  className="w-44 rounded-xl border border-blush/75 bg-white px-3 py-1.5 text-xs text-charcoal focus:border-plum focus:outline-none"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddCustomSize}
                >
                  Add
                </Button>
              </div>
            </div>

            <div className="space-y-3 border-t border-blush/40 pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-charcoal/80">
                  Available Colours *
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setColors((prev) => [
                      ...prev,
                      { name: "", hex: "#76536D" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Colour</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {colors.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 rounded-2xl border border-blush/60 bg-white p-3"
                  >
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : "#76536D"
                      }
                      onChange={(e) =>
                        setColors((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, hex: e.target.value } : item,
                          ),
                        )
                      }
                      className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border border-blush/60 bg-transparent"
                    />
                    <input
                      type="text"
                      required={idx === 0}
                      value={c.name}
                      onChange={(e) =>
                        setColors((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Colour name (e.g. Ivory)"
                      className="min-w-0 flex-1 rounded-lg border border-blush/70 px-3 py-1.5 text-xs text-charcoal focus:border-plum focus:outline-none"
                    />
                    {colors.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setColors((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg p-1.5 text-error/75 hover:bg-error/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Per-Size/Colour Stock */}
            <div className="border-t border-blush/40 pt-4">
              <button
                type="button"
                onClick={() => setShowVariantsSection((p) => !p)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-plum hover:text-aubergine cursor-pointer"
              >
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    showVariantsSection && "rotate-180",
                  )}
                />
                <span>
                  Optional: Set stock separately for each size &amp; colour (
                  {variants.length > 0
                    ? `${variants.length} active`
                    : "using single total stock"}
                  )
                </span>
              </button>

              {showVariantsSection ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleGenerateVariantsMatrix}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Build Size × Colour Stock List</span>
                    </Button>
                    {variants.length > 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setVariants([])}
                      >
                        Use Simple Stock Total Instead
                      </Button>
                    ) : null}
                  </div>

                  {variants.length > 0 ? (
                    <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-2xl border border-blush/60 bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-peach/60 text-[11px] font-semibold text-aubergine">
                          <tr>
                            <th className="px-3 py-2.5">Colour</th>
                            <th className="px-3 py-2.5">Size</th>
                            <th className="px-3 py-2.5">Stock Qty</th>
                            <th className="px-3 py-2.5 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-blush/35">
                          {variants.map((v, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-medium text-charcoal">
                                {v.color}
                              </td>
                              <td className="px-3 py-2 font-medium text-charcoal">
                                {v.size}
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={v.stock}
                                  onChange={(e) =>
                                    setVariants((prev) =>
                                      prev.map((row, i) =>
                                        i === idx
                                          ? {
                                              ...row,
                                              stock: Math.max(
                                                0,
                                                Number(e.target.value) || 0,
                                              ),
                                            }
                                          : row,
                                      ),
                                    )
                                  }
                                  className="w-20 rounded-lg border border-blush/70 px-2.5 py-1 text-xs"
                                />
                              </td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVariants((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    )
                                  }
                                  className="rounded-lg p-1 text-error/75 hover:bg-error/10 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>

          {/* Care & Highlights */}
          <section className="grid grid-cols-1 gap-5 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:grid-cols-2 sm:p-8">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Wash &amp; Care Notes
              </span>
              <textarea
                rows={3}
                value={careText}
                onChange={(e) => setCareText(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-xs text-charcoal focus:border-plum focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Key Garment Highlights
              </span>
              <textarea
                rows={3}
                value={detailsText}
                onChange={(e) => setDetailsText(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-xs text-charcoal focus:border-plum focus:outline-none"
              />
            </label>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-7 lg:col-span-4">
          {/* Pricing & Stock */}
          <section className="space-y-4 overflow-hidden rounded-3xl border border-[#A7F3D0] border-t-4 border-t-[#10B981] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="font-serif text-2xl font-bold text-[#18181B]">
              Price &amp; Stock
            </h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Selling Price (₹) *
              </span>
              <input
                type="number"
                required
                min={1}
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="2499"
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Original MRP (₹, optional)
              </span>
              <input
                type="number"
                min={1}
                step="1"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="3299"
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Available Stock Quantity *
              </span>
              {variants.length > 0 ? (
                <div className="rounded-xl border border-blush/70 bg-peach/35 px-4 py-2.5 text-sm font-semibold text-aubergine">
                  {computedVariantTotalStock} units (from {variants.length}{" "}
                  sizes/colours)
                </div>
              ) : (
                <input
                  type="number"
                  required
                  min={0}
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
                />
              )}
            </label>
          </section>

          {/* Category & Collections */}
          <section className="space-y-4 overflow-hidden rounded-3xl border border-[#FAC1C4] border-t-4 border-t-[#EF3D45] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="font-serif text-2xl font-bold text-[#18181B]">
              Category &amp; Collection
            </h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/80">
                Category *
              </span>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
              >
                <option value="" disabled>
                  Select category
                </option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-charcoal/80">
                Show Under Collections
              </span>
              <div className="flex flex-wrap gap-2">
                {TAG_OPTIONS.map((opt) => {
                  const checked = tags.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleTag(opt.value)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                        checked
                          ? "border-plum bg-plum text-ivory"
                          : "border-blush/75 bg-white text-charcoal/75 hover:border-plum",
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Storefront Visibility */}
          <section className="space-y-3 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-7">
            <h2 className="font-serif text-2xl font-semibold text-aubergine">
              Storefront Display
            </h2>

            <label className="flex items-center justify-between rounded-2xl border border-blush/55 bg-white px-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  Live on Website
                </p>
                <p className="text-xs text-charcoal/60">
                  Customers can see and buy this product
                </p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
            </label>

            <label className="flex items-center justify-between rounded-2xl border border-blush/55 bg-white px-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  Featured Product
                </p>
                <p className="text-xs text-charcoal/60">
                  Highlight in curated sections
                </p>
              </div>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
            </label>

            <label className="flex items-center justify-between rounded-2xl border border-blush/55 bg-white px-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  New Arrival
                </p>
                <p className="text-xs text-charcoal/60">
                  Show in New Arrivals &amp; add badge
                </p>
              </div>
              <input
                type="checkbox"
                checked={isNewArrival}
                onChange={(e) => setIsNewArrival(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
            </label>
          </section>
        </div>
      </div>
    </form>
  );
}
