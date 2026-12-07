"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Home,
  Loader2,
  MapPin,
} from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  addressInputSchema,
  INDIAN_STATES_AND_UTS,
} from "@/lib/validators/address";
import type { ApiResponse } from "@/types";
import {
  ADDRESS_TYPES,
  type AddressType,
  type SerializedAddress,
} from "@/types/address";

type AddressField =
  | "fullName"
  | "phoneNumber"
  | "pincode"
  | "state"
  | "city"
  | "locality"
  | "houseNumberOrBuilding"
  | "landmark"
  | "addressType";

type AddressFieldErrors = Partial<Record<AddressField, string>>;

interface AddressFormProps {
  mode: "create" | "edit";
  initialAddress?: SerializedAddress;
  defaultRecipient?: {
    fullName: string;
    phoneNumber: string;
  };
  returnTo?: string;
  onSaved?: (address: SerializedAddress) => void;
  onCancel?: () => void;
}

const TYPE_ICONS: Record<AddressType, typeof Home> = {
  Home,
  Work: Briefcase,
  Other: MapPin,
};

export function AddressForm({
  mode,
  initialAddress,
  defaultRecipient,
  returnTo = "/account/addresses",
  onSaved,
  onCancel,
}: AddressFormProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState(
    initialAddress?.fullName ?? defaultRecipient?.fullName ?? "",
  );
  const [phoneNumber, setPhoneNumber] = useState(
    initialAddress?.phoneNumber ?? defaultRecipient?.phoneNumber ?? "",
  );
  const [pincode, setPincode] = useState(initialAddress?.pincode ?? "");
  const [state, setState] = useState(initialAddress?.state ?? "Maharashtra");
  const [city, setCity] = useState(initialAddress?.city ?? "");
  const [locality, setLocality] = useState(initialAddress?.locality ?? "");
  const [houseNumberOrBuilding, setHouseNumberOrBuilding] = useState(
    initialAddress?.houseNumberOrBuilding ?? "",
  );
  const [landmark, setLandmark] = useState(initialAddress?.landmark ?? "");
  const [addressType, setAddressType] = useState<AddressType>(
    initialAddress?.addressType ?? "Home",
  );
  const [isDefault, setIsDefault] = useState<boolean>(
    initialAddress?.isDefault ?? mode === "create",
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<AddressFieldErrors>({});

  function clearError(field: AddressField) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = addressInputSchema.safeParse({
      fullName,
      phoneNumber,
      pincode,
      state,
      city,
      locality,
      houseNumberOrBuilding,
      landmark: landmark.trim() || null,
      addressType,
      isDefault,
    });

    if (!parsed.success) {
      const nextErrors: AddressFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as AddressField | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const endpoint =
        mode === "edit" && initialAddress
          ? `/api/addresses/${encodeURIComponent(initialAddress.id)}`
          : "/api/addresses";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await res.json()) as ApiResponse<{
        address: SerializedAddress;
      }>;

      if (!res.ok || !payload.success) {
        const msg = !payload.success
          ? payload.error.message
          : "Unable to save delivery address right now.";
        const details = !payload.success ? payload.error.details : undefined;

        if (details) {
          const mapped: AddressFieldErrors = {};
          const keys: AddressField[] = [
            "fullName",
            "phoneNumber",
            "pincode",
            "state",
            "city",
            "locality",
            "houseNumberOrBuilding",
            "landmark",
            "addressType",
          ];
          for (const k of keys) {
            if (details[k]?.[0]) mapped[k] = details[k][0];
          }
          setErrors(mapped);
        }

        setFormError(msg);
        return;
      }

      if (onSaved) {
        onSaved(payload.data.address);
        return;
      }

      router.push(returnTo);
      router.refresh();
    } catch {
      setFormError(
        "Unable to reach the server. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
      {!onCancel ? (
        <Link
          href={returnTo}
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>
            {returnTo === "/checkout"
              ? "Back to Checkout"
              : "Back to Saved Addresses"}
          </span>
        </Link>
      ) : null}

      <h2 className="font-serif text-2xl font-semibold text-aubergine sm:text-3xl">
        {mode === "edit" ? "Edit Delivery Address" : "Add Delivery Address"}
      </h2>
      <p className="mt-1.5 text-sm text-charcoal/75">
        Enter accurate Indian PIN code and street details for smooth doorstep
        delivery.
      </p>

      {formError ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-error/35 bg-error/8 p-4 text-xs leading-relaxed text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        {/* Recipient & Phone */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Recipient Full Name"
            name="fullName"
            autoComplete="name"
            placeholder="e.g. Ananya Deshmukh"
            disabled={submitting}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              clearError("fullName");
            }}
            error={errors.fullName}
          />

          <Input
            label="Mobile Number (10-Digit India)"
            name="phoneNumber"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            autoComplete="tel-national"
            placeholder="98XXXXXXXX"
            disabled={submitting}
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumber(e.target.value.replace(/\D/g, ""));
              clearError("phoneNumber");
            }}
            error={errors.phoneNumber}
          />
        </div>

        {/* Pincode, City, State */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="PIN Code"
            name="pincode"
            inputMode="numeric"
            maxLength={6}
            autoComplete="postal-code"
            placeholder="400050"
            disabled={submitting}
            value={pincode}
            onChange={(e) => {
              setPincode(e.target.value.replace(/\D/g, ""));
              clearError("pincode");
            }}
            error={errors.pincode}
          />

          <Input
            label="City / District"
            name="city"
            autoComplete="address-level2"
            placeholder="Mumbai"
            disabled={submitting}
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              clearError("city");
            }}
            error={errors.city}
          />

          <div className="w-full">
            <label
              htmlFor="address-state"
              className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
            >
              State / UT
            </label>
            <select
              id="address-state"
              name="state"
              disabled={submitting}
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                clearError("state");
              }}
              aria-invalid={errors.state ? "true" : undefined}
              className={cn(
                "w-full rounded-xl border bg-ivory px-3.5 py-3 text-sm text-charcoal transition-colors focus:border-plum focus:outline-none disabled:opacity-60",
                errors.state ? "border-error" : "border-blush/75",
              )}
            >
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {errors.state ? (
              <p className="mt-1.5 text-xs font-medium text-error">
                {errors.state}
              </p>
            ) : null}
          </div>
        </div>

        {/* House/Building & Locality */}
        <Input
          label="House / Flat No., Building & Street"
          name="houseNumberOrBuilding"
          autoComplete="address-line1"
          placeholder="Flat 704, Olive Residency, 14th Road"
          disabled={submitting}
          value={houseNumberOrBuilding}
          onChange={(e) => {
            setHouseNumberOrBuilding(e.target.value);
            clearError("houseNumberOrBuilding");
          }}
          error={errors.houseNumberOrBuilding}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Locality / Area / Sector"
            name="locality"
            autoComplete="address-line2"
            placeholder="Bandra West"
            disabled={submitting}
            value={locality}
            onChange={(e) => {
              setLocality(e.target.value);
              clearError("locality");
            }}
            error={errors.locality}
          />

          <Input
            label="Landmark (Optional)"
            name="landmark"
            placeholder="Near Mehboob Studio"
            disabled={submitting}
            value={landmark}
            onChange={(e) => {
              setLandmark(e.target.value);
              clearError("landmark");
            }}
            error={errors.landmark}
          />
        </div>

        {/* Address Type */}
        <div>
          <span className="mb-2 block text-xs font-semibold tracking-[0.1em] text-plum uppercase">
            Address Type
          </span>
          <div className="flex flex-wrap gap-2.5">
            {ADDRESS_TYPES.map((type) => {
              const Icon = TYPE_ICONS[type];
              const active = addressType === type;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={submitting}
                  onClick={() => setAddressType(type)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-plum bg-plum text-ivory"
                      : "border-blush/80 bg-ivory text-charcoal hover:border-plum",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{type}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Default Checkbox */}
        <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-charcoal/85">
          <input
            type="checkbox"
            checked={isDefault}
            disabled={submitting}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 rounded accent-plum"
          />
          <span>Set as my default delivery address</span>
        </label>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 border-t border-blush/40 pt-5">
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving Address...</span>
              </>
            ) : mode === "edit" ? (
              "Update Address"
            ) : (
              "Save Delivery Address"
            )}
          </Button>

          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={submitting}
              onClick={onCancel}
            >
              Cancel
            </Button>
          ) : (
            <Link
              href={returnTo}
              className={buttonClasses({ variant: "outline", size: "lg" })}
            >
              Cancel
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}
