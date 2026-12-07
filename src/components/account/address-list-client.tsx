"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Home,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiResponse } from "@/types";
import type { AddressType, SerializedAddress } from "@/types/address";

const TYPE_ICONS: Record<AddressType, typeof Home> = {
  Home,
  Work: Briefcase,
  Other: MapPin,
};

interface AddressListClientProps {
  initialAddresses: SerializedAddress[];
}

export function AddressListClient({
  initialAddresses,
}: AddressListClientProps) {
  const router = useRouter();
  const [addresses, setAddresses] =
    useState<SerializedAddress[]>(initialAddresses);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSetDefault(addressId: string) {
    setBusyId(addressId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/addresses/${encodeURIComponent(addressId)}/default`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
        },
      );
      const payload = (await res.json()) as ApiResponse<{
        addresses: SerializedAddress[];
      }>;

      if (!res.ok || !payload.success) {
        setFeedback({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to update default address.",
        });
        return;
      }

      setAddresses(payload.data.addresses);
      setFeedback({
        tone: "success",
        message: "Default delivery address updated.",
      });
      router.refresh();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while updating default address.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(addressId: string) {
    setBusyId(addressId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/addresses/${encodeURIComponent(addressId)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const payload = (await res.json()) as ApiResponse<{
        deletedId: string;
        addresses: SerializedAddress[];
      }>;

      if (!res.ok || !payload.success) {
        setFeedback({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to delete address.",
        });
        return;
      }

      setAddresses(payload.data.addresses);
      setFeedback({
        tone: "success",
        message: "Delivery address removed.",
      });
      router.refresh();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while removing address.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs font-semibold tracking-[0.14em] text-charcoal/70 uppercase">
          {addresses.length}{" "}
          {addresses.length === 1 ? "Saved Address" : "Saved Addresses"}
        </p>

        <Link
          href="/account/addresses/new"
          className={buttonClasses({ variant: "primary", size: "sm" })}
        >
          <Plus className="h-4 w-4" />
          <span>Add New Address</span>
        </Link>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed ${
            feedback.tone === "error"
              ? "border-error/35 bg-error/8 text-error"
              : "border-sage/65 bg-sage/15 text-aubergine"
          }`}
        >
          {feedback.tone === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="No saved delivery addresses yet"
          description="Add your home or office address in India for faster Cash on Delivery checkout."
          actionLabel="Add Delivery Address"
          actionHref="/account/addresses/new"
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {addresses.map((address) => {
            const Icon = TYPE_ICONS[address.addressType] ?? MapPin;
            const isBusy = busyId === address.id;

            return (
              <article
                key={address.id}
                className={`flex flex-col justify-between rounded-3xl border bg-ivory p-6 shadow-2xs transition-colors ${
                  address.isDefault
                    ? "border-plum/75 ring-1 ring-plum/25"
                    : "border-blush/65"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-peach px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                      <Icon className="h-3.5 w-3.5 text-plum" />
                      {address.addressType}
                    </span>

                    {address.isDefault ? (
                      <span className="rounded-full bg-plum px-3 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-ivory uppercase">
                        Default
                      </span>
                    ) : null}
                  </div>

                  <address className="mt-4 space-y-1 text-sm leading-relaxed not-italic text-charcoal/80">
                    <p className="font-serif text-xl font-semibold text-aubergine">
                      {address.fullName}
                    </p>
                    <p>{address.houseNumberOrBuilding}</p>
                    <p>{address.locality}</p>
                    {address.landmark ? (
                      <p className="text-xs text-charcoal/65">
                        Landmark: {address.landmark}
                      </p>
                    ) : null}
                    <p className="font-medium text-charcoal">
                      {address.city}, {address.state} – {address.pincode}
                    </p>
                    <p className="pt-1.5 text-xs font-medium text-charcoal/75">
                      Mobile: +91 {address.phoneNumber}
                    </p>
                  </address>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-blush/40 pt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/account/addresses/${address.id}/edit`}
                      className="inline-flex items-center gap-1 font-medium text-plum transition-colors hover:text-aubergine"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Link>

                    {!address.isDefault ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSetDefault(address.id)}
                        className="font-medium text-charcoal/75 underline underline-offset-4 transition-colors hover:text-aubergine disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy ? "Updating..." : "Set as Default"}
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(address.id)}
                    className="inline-flex items-center gap-1 font-medium text-charcoal/65 transition-colors hover:text-error disabled:opacity-50 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
