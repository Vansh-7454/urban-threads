"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApiResponse } from "@/types";
import type {
  SerializedOnboardingInvite,
  SerializedStore,
  StoreReadinessReport,
} from "@/types/saas";

interface StoreOnboardingWizardProps {
  token: string;
  invite: SerializedOnboardingInvite;
  store: SerializedStore;
  readiness: StoreReadinessReport;
}

export function StoreOnboardingWizard({
  token,
  invite,
  store,
  readiness,
}: StoreOnboardingWizardProps) {
  const router = useRouter();
  const [ownerFirstName, setOwnerFirstName] = useState(
    invite.ownerName.split(" ")[0] ?? "",
  );
  const [ownerLastName, setOwnerLastName] = useState(
    invite.ownerName.split(" ").slice(1).join(" ") || "Owner",
  );
  const [ownerPhone, setOwnerPhone] = useState("");
  const [password, setPassword] = useState("");
  const [storeName, setStoreName] = useState(store.name);
  const [tagline, setTagline] = useState(store.tagline);
  const [logoUrl, setLogoUrl] = useState(store.branding.logoUrl);
  const [primaryColor, setPrimaryColor] = useState(store.branding.primaryColor);
  const [accentColor, setAccentColor] = useState(store.branding.accentColor);
  const [contactEmail, setContactEmail] = useState(invite.ownerEmail);
  const [contactPhone, setContactPhone] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [shippingCharge, setShippingCharge] = useState("149");
  const [freeShippingThreshold, setFreeShippingThreshold] = useState("1999");
  const [announcementText, setAnnouncementText] = useState(
    `Welcome to ${store.name} · Complimentary delivery above ₹1,999`,
  );
  const [returnPolicy, setReturnPolicy] = useState(
    "Unworn garments with original tags are eligible for return or exchange within 7 days of delivery.",
  );
  const [shippingPolicy, setShippingPolicy] = useState(
    "Orders dispatch within 24–48 business hours from our studio warehouse with live courier tracking.",
  );
  const [privacyPolicy, setPrivacyPolicy] = useState(
    "Customer addresses and contact details are encrypted and used strictly for order fulfillment and requested alerts.",
  );
  const [termsPolicy, setTermsPolicy] = useState(
    "Standard retail terms apply across orders, exchanges, and Cash-on-Delivery confirmation.",
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/onboarding/${encodeURIComponent(token)}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerFirstName: ownerFirstName.trim(),
          ownerLastName: ownerLastName.trim(),
          ownerPhone: ownerPhone.trim(),
          password,
          storeName: storeName.trim(),
          tagline: tagline.trim(),
          logoUrl: logoUrl.trim(),
          primaryColor,
          accentColor,
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          storeAddress: storeAddress.trim(),
          shippingCharge: Number(shippingCharge) || 149,
          freeShippingThreshold: Number(freeShippingThreshold) || 1999,
          announcementText: announcementText.trim(),
          returnPolicy: returnPolicy.trim(),
          shippingPolicy: shippingPolicy.trim(),
          privacyPolicy: privacyPolicy.trim(),
          termsPolicy: termsPolicy.trim(),
        }),
      });

      const json = (await res.json()) as ApiResponse<{
        store: SerializedStore;
      }>;

      if (!res.ok || !json.success) {
        setError(
          !json.success
            ? json.error.message
            : "Could not complete store onboarding.",
        );
        return;
      }

      router.replace("/admin/onboarding");
      router.refresh();
    } catch {
      setError("Network error submitting onboarding setup.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              Client Store Onboarding · {invite.planCode} Plan
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
              Configure {store.name}
            </h1>
            <p className="mt-1 text-sm text-charcoal/70">
              Slug: <code className="font-mono text-xs">/s/{store.slug}</code> ·
              Expires{" "}
              {new Date(invite.expiresAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          <div className="rounded-2xl border border-blush/65 bg-peach/45 px-4 py-2.5 text-xs">
            <p className="font-semibold text-aubergine">
              Setup Checklist: {readiness.completedCount}/{readiness.totalCount} Ready
            </p>
            <p className="text-charcoal/70">
              Complete details below, then add your first product &amp; category.
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Owner Account */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            1. Store Owner Account
          </h2>
          <p className="text-xs text-charcoal/65">
            Invited Email: <strong>{invite.ownerEmail}</strong>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                First Name *
              </span>
              <input
                required
                value={ownerFirstName}
                onChange={(e) => setOwnerFirstName(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                Last Name *
              </span>
              <input
                required
                value={ownerLastName}
                onChange={(e) => setOwnerLastName(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Owner Phone *
            </span>
            <input
              required
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="+91 98200 12345"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Admin Password (min 8 chars) *
            </span>
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong admin password"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
        </section>

        {/* Store Profile & Branding */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            2. Store Profile &amp; Branding
          </h2>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Store Display Name *
            </span>
            <input
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Brand Tagline *
            </span>
            <input
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Logo URL or Image Path
            </span>
            <input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="/images/brand/logo.png or https://..."
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-blush/70 bg-white px-3 py-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-xs font-medium">Primary ({primaryColor})</span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-blush/70 bg-white px-3 py-2">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-xs font-medium">Accent ({accentColor})</span>
            </label>
          </div>
        </section>

        {/* Contact & Shipping Defaults */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            3. Contact &amp; Shipping Rules
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                Support Email *
              </span>
              <input
                required
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                Support Phone *
              </span>
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 22 4000 1234"
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Business / Studio Address *
            </span>
            <textarea
              required
              rows={2}
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              placeholder="Studio address, City, State & PIN"
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                Shipping Charge (₹)
              </span>
              <input
                type="number"
                min={0}
                value={shippingCharge}
                onChange={(e) => setShippingCharge(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-charcoal/75">
                Free Shipping Threshold (₹)
              </span>
              <input
                type="number"
                min={0}
                value={freeShippingThreshold}
                onChange={(e) => setFreeShippingThreshold(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Announcement Bar Text
            </span>
            <input
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
        </section>

        {/* Store Policies */}
        <section className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            4. Store Policies
          </h2>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Return Policy *
            </span>
            <textarea
              required
              rows={2}
              value={returnPolicy}
              onChange={(e) => setReturnPolicy(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Shipping Policy *
            </span>
            <textarea
              required
              rows={2}
              value={shippingPolicy}
              onChange={(e) => setShippingPolicy(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Privacy Policy *
            </span>
            <textarea
              required
              rows={2}
              value={privacyPolicy}
              onChange={(e) => setPrivacyPolicy(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase text-charcoal/75">
              Terms &amp; Conditions
            </span>
            <textarea
              rows={2}
              value={termsPolicy}
              onChange={(e) => setTermsPolicy(e.target.value)}
              className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
            />
          </label>
        </section>
      </div>

      <div className="flex items-center justify-end gap-4 rounded-3xl border border-blush/60 bg-ivory p-5">
        <CheckCircle2 className="h-5 w-5 text-plum" />
        <p className="flex-1 text-xs text-charcoal/75">
          Completing this step provisions your isolated store workspace and logs you directly into your Store Admin console.
        </p>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Rocket className="h-4 w-4" />
          )}
          <span>Activate Store Workspace</span>
        </Button>
      </div>
    </form>
  );
}
