"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { AdminImageField } from "@/components/admin/admin-image-picker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedStoreSettings } from "@/types/admin";

interface AdminSettingsClientProps {
  initialSettings: SerializedStoreSettings;
}

export function AdminSettingsClient({
  initialSettings,
}: AdminSettingsClientProps) {
  const [storeName, setStoreName] = useState(initialSettings.storeName);
  const [tagline, setTagline] = useState(initialSettings.tagline);
  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl);
  const [contactEmail, setContactEmail] = useState(
    initialSettings.contactEmail,
  );
  const [contactPhone, setContactPhone] = useState(
    initialSettings.contactPhone,
  );
  const [storeAddress, setStoreAddress] = useState(
    initialSettings.storeAddress,
  );
  const [shippingCharge, setShippingCharge] = useState(
    String(initialSettings.shippingCharge),
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    String(initialSettings.freeShippingThreshold),
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(initialSettings.lowStockThreshold),
  );
  const [abandonedCartThresholdHours, setAbandonedCartThresholdHours] =
    useState(String(initialSettings.abandonedCartThresholdHours ?? 24));
  const [announcementText, setAnnouncementText] = useState(
    initialSettings.announcementText,
  );
  const [primaryColor, setPrimaryColor] = useState(
    initialSettings.primaryColor ?? "#4F234B",
  );
  const [accentColor, setAccentColor] = useState(
    initialSettings.accentColor ?? "#B8734B",
  );
  const [returnPolicy, setReturnPolicy] = useState(
    initialSettings.returnPolicy ?? "",
  );
  const [shippingPolicy, setShippingPolicy] = useState(
    initialSettings.shippingPolicy ?? "",
  );
  const [privacyPolicy, setPrivacyPolicy] = useState(
    initialSettings.privacyPolicy ?? "",
  );
  const [termsPolicy, setTermsPolicy] = useState(
    initialSettings.termsPolicy ?? "",
  );
  const [updatedAt, setUpdatedAt] = useState<string | null>(
    initialSettings.updatedAt,
  );
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const payload = {
        storeName: storeName.trim(),
        tagline: tagline.trim(),
        logoUrl: logoUrl.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        storeAddress: storeAddress.trim(),
        currency: "INR" as const,
        shippingCharge: Math.max(0, Math.floor(Number(shippingCharge) || 0)),
        freeShippingThreshold: Math.max(
          0,
          Math.floor(Number(freeShippingThreshold) || 0),
        ),
        lowStockThreshold: Math.max(
          1,
          Math.floor(Number(lowStockThreshold) || 5),
        ),
        abandonedCartThresholdHours: Math.min(
          720,
          Math.max(1, Math.floor(Number(abandonedCartThresholdHours) || 24)),
        ),
        announcementText: announcementText.trim(),
        primaryColor: primaryColor.trim(),
        accentColor: accentColor.trim(),
        returnPolicy: returnPolicy.trim(),
        shippingPolicy: shippingPolicy.trim(),
        privacyPolicy: privacyPolicy.trim(),
        termsPolicy: termsPolicy.trim(),
      };

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as ApiResponse<{
        settings: SerializedStoreSettings;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Failed to save store settings.",
        });
        return;
      }

      setUpdatedAt(json.data.settings.updatedAt);
      setBanner({
        tone: "success",
        text: "Store configuration saved to MongoDB.",
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while saving settings.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
            Global Configuration
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            Store <span className="italic text-plum">Settings</span>
          </h1>
          <p className="mt-1 text-sm text-charcoal/75">
            Manage brand identity, customer support contact info, shipping
            thresholds, and warehouse alert rules.
          </p>
        </div>

        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Save Settings</span>
            </>
          )}
        </Button>
      </header>

      {banner ? (
        <div
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/15 text-charcoal"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-plum" />
          ) : null}
          <span>{banner.text}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Brand Identity & Contact */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Brand Identity &amp; Support Contact
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Store Name *
              </span>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Brand Tagline *
              </span>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
          </div>

          <AdminImageField
            folder="brand"
            label="Brand Logo (Optional)"
            value={logoUrl}
            onChange={setLogoUrl}
            helperText="Upload a logo image or leave blank to use the default URBAN THREADS monogram."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Support Email *
              </span>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Support Phone *
              </span>
              <input
                type="text"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Registered Showroom / Atelier Address *
            </span>
            <textarea
              required
              rows={2}
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Storefront Announcement Bar
            </span>
            <input
              type="text"
              maxLength={240}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="Complimentary Pan-India Shipping Above ₹999 · Cash on Delivery Available"
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
          </label>
        </section>

        {/* Commerce & Inventory Rules */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Shipping, Currency &amp; Stock Rules
          </h2>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Store Currency
            </span>
            <input
              type="text"
              disabled
              value="INR (₹ Indian Rupee)"
              className="w-full rounded-xl border border-blush/60 bg-peach/35 px-3.5 py-2.5 text-sm font-medium text-aubergine"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Standard Shipping Charge (₹) *
            </span>
            <input
              type="number"
              required
              min={0}
              max={5000}
              value={shippingCharge}
              onChange={(e) => setShippingCharge(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Free Shipping Threshold (₹) *
            </span>
            <input
              type="number"
              required
              min={0}
              max={100000}
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Low-Stock Alert Threshold (Units) *
            </span>
            <input
              type="number"
              required
              min={1}
              max={500}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
            <p className="text-xs text-charcoal/60">
              Products at or below this count trigger Low Stock dashboard and
              notification alerts.
            </p>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-charcoal/75 uppercase">
              Abandoned Cart Inactivity Threshold (Hours) *
            </span>
            <input
              type="number"
              required
              min={1}
              max={720}
              value={abandonedCartThresholdHours}
              onChange={(e) => setAbandonedCartThresholdHours(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
            />
            <p className="text-xs text-charcoal/60">
              Shopping bags left inactive longer than this period qualify for
              abandoned-cart recovery analytics &amp; opted-in reminders.
            </p>
          </label>

          {updatedAt ? (
            <p className="border-t border-blush/40 pt-3 text-xs text-charcoal/60">
              Last saved:{" "}
              {new Date(updatedAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          ) : null}
        </section>

        {/* Brand Palette & Store Policies */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-aubergine">
                Brand Palette &amp; Store Policies
              </h2>
              <p className="text-xs text-charcoal/65">
                Required before launch approval. Applied solely to this store&apos;s branded storefront.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-3 rounded-2xl border border-blush/70 bg-white px-4 py-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <div>
                <span className="block text-xs font-semibold text-charcoal/80 uppercase">
                  Primary Brand Colour
                </span>
                <span className="font-mono text-xs text-charcoal/65">
                  {primaryColor}
                </span>
              </div>
            </label>

            <label className="flex items-center gap-3 rounded-2xl border border-blush/70 bg-white px-4 py-3">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <div>
                <span className="block text-xs font-semibold text-charcoal/80 uppercase">
                  Secondary Accent Colour
                </span>
                <span className="font-mono text-xs text-charcoal/65">
                  {accentColor}
                </span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Return &amp; Exchange Policy
              </span>
              <textarea
                rows={3}
                value={returnPolicy}
                onChange={(e) => setReturnPolicy(e.target.value)}
                placeholder="Describe return window, condition requirements, and replacement terms..."
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Shipping &amp; Dispatch Policy
              </span>
              <textarea
                rows={3}
                value={shippingPolicy}
                onChange={(e) => setShippingPolicy(e.target.value)}
                placeholder="Describe dispatch cutoffs, metro/ROI timelines, and courier coverage..."
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Privacy Policy
              </span>
              <textarea
                rows={3}
                value={privacyPolicy}
                onChange={(e) => setPrivacyPolicy(e.target.value)}
                placeholder="Explain how customer order and contact data are handled..."
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Terms &amp; Conditions
              </span>
              <textarea
                rows={3}
                value={termsPolicy}
                onChange={(e) => setTermsPolicy(e.target.value)}
                placeholder="Store terms of sale and COD verification rules..."
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>
          </div>
        </section>
      </div>
    </form>
  );
}
