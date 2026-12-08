"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Heart,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import type { Product, ProductColor } from "@/types/storefront";
import { useStore } from "@/context/store-context";
import { indianPincodeSchema } from "@/lib/validation";
import { ProductGallery } from "@/components/products/product-gallery";
import { PriceDisplay } from "@/components/products/price-display";
import { RatingDisplay } from "@/components/products/rating-display";
import { ColorSelector } from "@/components/products/color-selector";
import { SizeSelector } from "@/components/products/size-selector";
import { QuantitySelector } from "@/components/products/quantity-selector";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SIZE_GUIDE_ROWS = [
  { size: "XS", chest: "36", shoulder: "16.5", length: "26.5" },
  { size: "S", chest: "38", shoulder: "17.2", length: "27.5" },
  { size: "M", chest: "40", shoulder: "18.0", length: "28.5" },
  { size: "L", chest: "42", shoulder: "18.8", length: "29.5" },
  { size: "XL", chest: "44", shoulder: "19.5", length: "30.5" },
  { size: "XXL", chest: "46", shoulder: "20.2", length: "31.5" },
];

export function ProductDetailClient({ product }: { product: Product }) {
  const { addToCart, isInWishlist, toggleWishlist, hydrated } = useStore();
  const [selectedColor, setSelectedColor] = useState<ProductColor>(
    product.colors[0] ?? { name: "Default", hex: "#242424" },
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes.length === 1 ? (product.sizes[0] ?? "") : "",
  );
  const [quantity, setQuantity] = useState(1);
  const [sizeError, setSizeError] = useState("");
  const [colorError, setColorError] = useState("");
  const [stockError, setStockError] = useState("");
  const [addingToBag, setAddingToBag] = useState(false);
  const [addedBanner, setAddedBanner] = useState(false);

  // Delivery Pincode Checker
  const [pincode, setPincode] = useState("");
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeResult, setPincodeResult] = useState<string | null>(null);

  // Size Guide Modal & Info Accordions
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>("fabric");

  const wishlisted = hydrated && isInWishlist(product.id);

  const availableVariantStock = (() => {
    if (product.variants && product.variants.length > 0 && selectedSize && selectedColor?.name) {
      const v = product.variants.find(
        (item) =>
          item.size.toLowerCase() === selectedSize.toLowerCase() &&
          item.color.toLowerCase() === selectedColor.name.toLowerCase(),
      );
      return v ? v.stock : 0;
    }
    return product.stock;
  })();

  const isOutOfStock = availableVariantStock <= 0;

  async function handleAddToCart() {
    if (addingToBag) return;
    let valid = true;
    setStockError("");

    if (product.colors.length > 0 && !selectedColor?.name) {
      setColorError("Please select a colour.");
      valid = false;
    } else {
      setColorError("");
    }

    if (product.sizes.length > 0 && !selectedSize) {
      setSizeError("Please select a size before adding to bag.");
      valid = false;
    } else {
      setSizeError("");
    }

    if (!valid) return;

    if (isOutOfStock) {
      setStockError("This variant is currently out of stock.");
      return;
    }

    setAddingToBag(true);
    const result = await addToCart(product, {
      size: selectedSize || "One Size",
      color: selectedColor.name,
      colorHex: selectedColor.hex,
      quantity,
      openDrawer: true,
    });
    setAddingToBag(false);

    if (!result.ok) {
      setStockError(result.error ?? "Unable to add this item right now.");
      return;
    }

    setAddedBanner(true);
    window.setTimeout(() => setAddedBanner(false), 3000);
  }

  function handleCheckPincode(event: FormEvent) {
    event.preventDefault();
    const parsed = indianPincodeSchema.safeParse(pincode);
    if (!parsed.success) {
      setPincodeError(
        parsed.error.issues[0]?.message ?? "Enter a valid 6-digit PIN code.",
      );
      setPincodeResult(null);
      return;
    }
    setPincodeError("");
    setPincodeResult(
      `Deliverable to ${parsed.data} in 3–5 business days · Cash on Delivery available.`,
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-14">
        {/* Left: Gallery */}
        <div className="min-w-0 lg:col-span-6 xl:col-span-7">
          <ProductGallery
            images={product.images}
            productName={product.name}
            activeImageUrl={selectedColor.image}
          />
        </div>

        {/* Right: Product Purchase Panel */}
        <div className="min-w-0 lg:col-span-6 xl:col-span-5">
          <p className="text-[11px] font-medium tracking-[0.2em] text-accent uppercase">
            {product.category.replace("-", " ")} &nbsp;·&nbsp; SKU {product.sku}
          </p>

          <h1 className="mt-2 font-serif text-3xl leading-tight font-medium text-primary sm:text-4xl">
            {product.name}
          </h1>

          <p className="mt-2 text-sm text-muted">{product.subtitle}</p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
            <PriceDisplay
              price={product.price}
              originalPrice={product.originalPrice}
              size="lg"
            />
            <RatingDisplay
              rating={product.rating}
              reviewCount={product.reviewCount}
            />
          </div>

          <p className="mt-2 text-xs text-muted">
            Inclusive of all taxes ·{" "}
            <span className="text-success">
              {product.stock > 5
                ? "In Stock — Ready to Dispatch"
                : `Only ${product.stock} pieces left`}
            </span>
          </p>

          {/* Selectors */}
          <div className="mt-6 space-y-6">
            <ColorSelector
              colors={product.colors}
              selectedColor={selectedColor.name}
              onSelect={(color) => {
                setSelectedColor(color);
                setColorError("");
              }}
              error={colorError}
            />

            <SizeSelector
              sizes={product.sizes}
              selectedSize={selectedSize}
              onSelect={(size) => {
                setSelectedSize(size);
                setSizeError("");
              }}
              error={sizeError}
              onOpenSizeGuide={() => setSizeGuideOpen(true)}
            />

            <div>
              <span className="mb-2.5 block text-xs font-medium tracking-[0.12em] text-primary uppercase">
                Quantity
              </span>
              <QuantitySelector
                value={quantity}
                disabled={isOutOfStock || addingToBag}
                max={Math.max(1, Math.min(20, availableVariantStock))}
                onChange={(next) => {
                  setQuantity(next);
                  setStockError("");
                }}
              />
            </div>
          </div>

          {stockError ? (
            <p role="alert" className="mt-4 text-xs font-medium text-error">
              {stockError}
            </p>
          ) : null}

          {/* Primary Actions */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              size="lg"
              disabled={isOutOfStock || addingToBag}
              onClick={() => void handleAddToCart()}
              className="min-w-[160px] flex-1"
            >
              {addingToBag
                ? "Adding to Bag..."
                : isOutOfStock
                  ? "Out of Stock"
                  : "Add to Bag"}
            </Button>

            <Button
              size="lg"
              variant="outline"
              onClick={() => void toggleWishlist(product)}
              aria-pressed={wishlisted}
              className={cn(
                "shrink-0 border-2",
                wishlisted
                  ? "border-[#EF3D45] bg-[#FCE7E8] text-[#EF3D45]"
                  : "border-[#DCEEF9] hover:border-[#EF3D45] hover:text-[#EF3D45]",
              )}
            >
              <Heart className={cn("h-4 w-4", wishlisted && "fill-[#EF3D45] text-[#EF3D45]")} />
              {wishlisted ? "Saved" : "Wishlist"}
            </Button>
          </div>

          {addedBanner ? (
            <p className="mt-3 flex items-center gap-2 text-xs font-medium text-success">
              <CheckCircle2 className="h-4 w-4" />
              Added to your shopping bag.
            </p>
          ) : null}

          {/* Pincode Delivery Checker */}
          <div className="mt-8 border border-border bg-surface/70 p-4">
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.12em] text-primary uppercase">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              <span>Check Delivery Availability</span>
            </div>

            <form onSubmit={handleCheckPincode} className="mt-3 flex min-w-0 gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, ""));
                  if (pincodeError) setPincodeError("");
                }}
                placeholder="Enter 6-digit Indian PIN code"
                aria-label="Enter 6-digit Indian PIN code"
                className="w-full min-w-0 flex-1 border border-border bg-background px-3 py-2 text-sm text-primary placeholder:text-muted/70 focus:border-primary focus:outline-none"
              />
              <Button type="submit" variant="outline" size="sm" className="shrink-0">
                Check
              </Button>
            </form>

            {pincodeError ? (
              <p className="mt-2 text-xs text-error">{pincodeError}</p>
            ) : null}
            {pincodeResult ? (
              <p className="mt-2 text-xs text-success">{pincodeResult}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border/70 pt-3 text-xs text-muted sm:grid-cols-2">
              <span className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 text-primary" />
                Free shipping above ₹1,999
              </span>
              <span className="flex items-center gap-2">
                <PackageCheck className="h-3.5 w-3.5 text-primary" />
                Cash on Delivery available
              </span>
              <span className="flex items-center gap-2 sm:col-span-2">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                14-day easy size exchanges &amp; returns
              </span>
            </div>
          </div>

          {/* Description & Details Accordions */}
          <div className="mt-8 divide-y divide-border border-y border-border">
            <div>
              <button
                type="button"
                onClick={() =>
                  setOpenAccordion(
                    openAccordion === "description" ? null : "description",
                  )
                }
                aria-expanded={openAccordion === "description"}
                className="flex w-full items-center justify-between py-4 text-left text-xs font-semibold tracking-[0.14em] text-primary uppercase cursor-pointer"
              >
                <span>Description &amp; Fit</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform",
                    openAccordion === "description" && "rotate-180",
                  )}
                />
              </button>
              {openAccordion === "description" ? (
                <div className="space-y-3 pb-5 text-sm leading-relaxed text-muted">
                  <p>{product.description}</p>
                  <p>
                    <strong className="font-medium text-primary">Fit:</strong>{" "}
                    {product.fit}
                  </p>
                </div>
              ) : null}
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  setOpenAccordion(openAccordion === "fabric" ? null : "fabric")
                }
                aria-expanded={openAccordion === "fabric"}
                className="flex w-full items-center justify-between py-4 text-left text-xs font-semibold tracking-[0.14em] text-primary uppercase cursor-pointer"
              >
                <span>Fabric &amp; Material Details</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform",
                    openAccordion === "fabric" && "rotate-180",
                  )}
                />
              </button>
              {openAccordion === "fabric" ? (
                <div className="space-y-3 pb-5 text-sm text-muted">
                  <p className="font-medium text-primary">{product.fabric}</p>
                  <ul className="list-disc space-y-1.5 pl-4">
                    {product.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  setOpenAccordion(openAccordion === "care" ? null : "care")
                }
                aria-expanded={openAccordion === "care"}
                className="flex w-full items-center justify-between py-4 text-left text-xs font-semibold tracking-[0.14em] text-primary uppercase cursor-pointer"
              >
                <span>Garment Care &amp; Product Info</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform",
                    openAccordion === "care" && "rotate-180",
                  )}
                />
              </button>
              {openAccordion === "care" ? (
                <div className="space-y-3 pb-5 text-sm text-muted">
                  <ul className="list-disc space-y-1.5 pl-4">
                    {product.care.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted/80">
                    Country of Origin: India · Manufactured &amp; Marketed by
                    URBAN THREADS Apparel Studio, Mumbai.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Size Guide Modal */}
      {sizeGuideOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
        >
          <div
            className="fixed inset-0 bg-primary/45"
            onClick={() => setSizeGuideOpen(false)}
            aria-hidden
          />
          <div className="relative z-10 w-full max-w-lg border border-border bg-background p-6 shadow-lg sm:p-8">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-primary">
                  Size Guide
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Garment measurements in inches (approximate)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Close size guide"
                className="p-1 text-primary hover:text-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs tracking-[0.1em] text-muted uppercase">
                    <th className="py-2.5 pr-4 font-medium">Size</th>
                    <th className="py-2.5 pr-4 font-medium">Chest (in)</th>
                    <th className="py-2.5 pr-4 font-medium">Shoulder (in)</th>
                    <th className="py-2.5 font-medium">Length (in)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-primary">
                  {SIZE_GUIDE_ROWS.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2.5 pr-4 font-medium">{row.size}</td>
                      <td className="py-2.5 pr-4">{row.chest}</td>
                      <td className="py-2.5 pr-4">{row.shoulder}</td>
                      <td className="py-2.5">{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-5 text-xs text-muted">
              Between sizes? For our relaxed linen and Supima silhouettes, take
              your usual size for an effortless drape or size down for a closer
              fit.
            </p>
          </div>
        </div>
      ) : null}
      {/* Sticky Mobile Add to Bag Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-white/96 px-4 py-3 shadow-lg backdrop-blur-sm lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-charcoal">
            {product.name}
          </p>
          <PriceDisplay
            price={product.price}
            originalPrice={product.originalPrice}
            size="sm"
          />
        </div>
        <Button size="md" onClick={handleAddToCart} className="shrink-0">
          Add to Bag
        </Button>
      </div>
    </>
  );
}
