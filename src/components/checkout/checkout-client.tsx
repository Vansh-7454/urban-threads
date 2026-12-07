"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Briefcase,
  Gift,
  Home,
  Info,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { AddressForm } from "@/components/account/address-form";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/context/store-context";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type {
  AddressType,
  CheckoutSessionData,
  SerializedAddress,
} from "@/types/address";
import type { PublicUser } from "@/types/auth";
import type { SerializedCustomerOrder } from "@/types/order";

const TYPE_ICONS: Record<AddressType, typeof Home> = {
  Home,
  Work: Briefcase,
  Other: MapPin,
};

interface CheckoutClientProps {
  user: PublicUser;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ord_${crypto.randomUUID().replace(/-/g, "")}`;
  }
  return `ord_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutClient({ user }: CheckoutClientProps) {
  const router = useRouter();
  const {
    hydrated: storeHydrated,
    syncing: storeSyncing,
    refreshCart,
  } = useStore();

  const [checkoutData, setCheckoutData] = useState<CheckoutSessionData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [addressFormMode, setAddressFormMode] = useState<
    "closed" | "create" | "edit"
  >("closed");
  const [editingAddress, setEditingAddress] =
    useState<SerializedAddress | null>(null);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  const [couponInput, setCouponInput] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description: string;
    discountAmount: number;
  } | null>(null);

  const [loyaltyBalance, setLoyaltyBalance] = useState(0);
  const [minRedeemPoints, setMinRedeemPoints] = useState(50);
  const [redeemPointsApplied, setRedeemPointsApplied] = useState(0);
  const [loyaltyDiscount, setLoyaltyDiscount] = useState(0);
  const [loyaltyLoading, setLoyaltyLoading] = useState(false);
  const [loyaltyError, setLoyaltyError] = useState<string | null>(null);

  const isDev = process.env.NODE_ENV === "development";

  const loadCheckoutSession = useCallback(
    async (preferredAddressId?: string | null) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch("/api/checkout", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<CheckoutSessionData>;

        if (!res.ok || !payload.success) {
          setLoadError(
            !payload.success
              ? payload.error.message
              : "Unable to load checkout details right now.",
          );
          return;
        }

        const data = payload.data;
        setCheckoutData(data);

        const resolvedSelection =
          preferredAddressId &&
          data.addresses.some((a) => a.id === preferredAddressId)
            ? preferredAddressId
            : data.selectedAddressId;

        setSelectedAddressId(resolvedSelection);

        if (data.addresses.length === 0) {
          setAddressFormMode("create");
        }

        try {
          const loyaltyRes = await fetch("/api/account/loyalty", {
            credentials: "same-origin",
            cache: "no-store",
          });
          if (loyaltyRes.ok) {
            const lJson = (await loyaltyRes.json()) as ApiResponse<{
              loyalty: { pointsBalance: number; minRedeemPoints: number };
            }>;
            if (lJson.success) {
              setLoyaltyBalance(lJson.data.loyalty.pointsBalance);
              setMinRedeemPoints(lJson.data.loyalty.minRedeemPoints);
            }
          }
        } catch {
          // Non-critical loyalty balance fetch
        }
      } catch {
        setLoadError(
          "Unable to reach the server. Please check your connection and try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Wait until any post-login guest cart merge finishes in StoreProvider before fetching /api/checkout
  useEffect(() => {
    if (!storeHydrated || storeSyncing) return;
    void loadCheckoutSession();
  }, [storeHydrated, storeSyncing, loadCheckoutSession]);

  async function handlePlaceOrder() {
    if (placingOrder) return;

    if (!selectedAddressId) {
      setOrderError(
        "Please select or add a delivery address before placing your order.",
      );
      return;
    }

    setPlacingOrder(true);
    setOrderError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddressId,
          paymentMethod: "COD",
          idempotencyKey: idempotencyKeyRef.current,
          couponCode: appliedCoupon?.code ?? null,
          redeemLoyaltyPoints: redeemPointsApplied,
        }),
      });

      const payload = (await res.json()) as ApiResponse<{
        order: SerializedCustomerOrder;
        idempotentReplay: boolean;
      }>;

      if (!res.ok || !payload.success) {
        const msg = !payload.success
          ? payload.error.message
          : "Unable to place your order right now. Please review your bag and try again.";
        setOrderError(msg);
        // Issue a fresh idempotency key for a subsequent corrected attempt
        idempotencyKeyRef.current = createIdempotencyKey();
        void loadCheckoutSession(selectedAddressId);
        setPlacingOrder(false);
        return;
      }

      await refreshCart();
      router.replace(
        `/order-success/${encodeURIComponent(payload.data.order.orderNumber)}`,
      );
    } catch {
      setOrderError(
        "Unable to reach the server while placing your order. Retrying safely will not duplicate your order.",
      );
      setPlacingOrder(false);
    }
  }

  if (!storeHydrated || storeSyncing || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mb-8 h-10 w-56 animate-pulse rounded-2xl bg-ivory/80" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="h-64 animate-pulse rounded-3xl border border-blush/45 bg-ivory/75" />
            <div className="h-44 animate-pulse rounded-3xl border border-blush/45 bg-ivory/75" />
          </div>
          <div className="h-96 animate-pulse rounded-3xl border border-blush/45 bg-ivory/75 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={<AlertCircle className="h-5 w-5" />}
          title="Unable to load checkout"
          description={loadError}
          actionLabel="Return to Shopping Bag"
          actionHref="/cart"
        />
      </div>
    );
  }

  if (!checkoutData || checkoutData.cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        {checkoutData && checkoutData.cart.notices.length > 0 ? (
          <div
            role="status"
            className="mb-6 flex items-start gap-2.5 rounded-2xl border border-caramel/45 bg-ivory p-4 text-xs leading-relaxed text-charcoal"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <ul className="space-y-1">
              {checkoutData.cart.notices.map((n, idx) => (
                <li key={`${n.type}-${idx}`}>{n.message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Your shopping bag is empty"
          description="Add available URBAN THREADS pieces to your bag before proceeding to checkout."
          actionLabel="Explore Collection"
          actionHref="/shop"
        />
      </div>
    );
  }

  const { cart, addresses, paymentMethod } = checkoutData;
  const { summary } = cart;
  const couponDiscount = appliedCoupon
    ? Math.min(summary.subtotal, appliedCoupon.discountAmount)
    : 0;
  const afterCouponSubtotal = Math.max(0, summary.subtotal - couponDiscount);
  const effectiveLoyaltyDiscount = Math.min(
    afterCouponSubtotal,
    loyaltyDiscount,
  );
  const effectiveSubtotal = Math.max(
    0,
    afterCouponSubtotal - effectiveLoyaltyDiscount,
  );
  const effectiveShipping =
    effectiveSubtotal === 0 && summary.subtotal === 0
      ? 0
      : effectiveSubtotal >= summary.freeShippingThreshold
        ? 0
        : summary.shippingFee || 149;
  const finalPayable = effectiveSubtotal + effectiveShipping;

  async function handleToggleLoyaltyPoints(apply: boolean) {
    if (loyaltyLoading) return;
    setLoyaltyError(null);
    if (!apply) {
      setRedeemPointsApplied(0);
      setLoyaltyDiscount(0);
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }

    const maxEligible = Math.min(
      loyaltyBalance,
      Math.floor((afterCouponSubtotal * 20) / 100),
    );
    if (maxEligible < minRedeemPoints) {
      setLoyaltyError(
        `Redeeming requires at least ${minRedeemPoints} points and a qualifying subtotal.`,
      );
      return;
    }

    setLoyaltyLoading(true);
    try {
      const res = await fetch("/api/loyalty/preview", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pointsToRedeem: maxEligible }),
      });
      const json = (await res.json()) as ApiResponse<{
        pointsApplied: number;
        discountAmountInr: number;
      }>;
      if (!res.ok || !json.success) {
        setLoyaltyError(
          !json.success ? json.error.message : "Unable to apply loyalty points.",
        );
        return;
      }
      setRedeemPointsApplied(json.data.pointsApplied);
      setLoyaltyDiscount(json.data.discountAmountInr);
      idempotencyKeyRef.current = createIdempotencyKey();
    } catch {
      setLoyaltyError("Unable to reach the server to preview loyalty points.");
    } finally {
      setLoyaltyLoading(false);
    }
  }

  async function handleApplyCoupon() {
    if (!couponInput.trim() || applyingCoupon) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/apply", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim().toUpperCase() }),
      });
      const payload = (await res.json()) as ApiResponse<{
        coupon: {
          code: string;
          description: string;
          discountAmount: number;
        };
      }>;
      if (!res.ok || !payload.success) {
        setAppliedCoupon(null);
        setCouponError(
          !payload.success ? payload.error.message : "Invalid coupon code.",
        );
        return;
      }
      setAppliedCoupon(payload.data.coupon);
      idempotencyKeyRef.current = createIdempotencyKey();
    } catch {
      setCouponError("Unable to verify coupon right now.");
    } finally {
      setApplyingCoupon(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Link
        href="/cart"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Shopping Bag</span>
      </Link>

      <header className="mt-4 mb-8 border-b border-[#E2E8F0] pb-6 sm:mb-10">
        <span className="inline-block rounded-full bg-[#E8F5FC] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#1677BB] uppercase">
          Secure Member Checkout
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-[#18181B] sm:text-5xl">
          Complete Your <span className="font-script font-bold text-[#EF3D45]">Order</span>
        </h1>
        <p className="mt-2 text-sm text-[#526071]">
          Signed in as{" "}
          <span className="font-semibold text-[#18181B]">{user.fullName}</span> (
          {user.email})
        </p>
      </header>

      {/* Server Price / Stock Adjustment Notices */}
      {cart.notices.length > 0 ? (
        <div
          role="status"
          className="mb-8 flex items-start gap-3 rounded-2xl border border-caramel/45 bg-ivory p-4 text-xs leading-relaxed text-charcoal shadow-2xs"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <div>
            <p className="font-semibold text-aubergine">
              Live Catalog Availability &amp; Pricing Update
            </p>
            <ul className="mt-1 space-y-0.5 text-charcoal/80">
              {cart.notices.map((notice, idx) => (
                <li key={`${notice.type}-${idx}`}>{notice.message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Delivery Address + Payment Method */}
        <div className="space-y-8 lg:col-span-7">
          {/* SECTION A: DELIVERY ADDRESS */}
          <section
            aria-labelledby="checkout-address-heading"
            className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-plum uppercase">
                  Step 1 of 2
                </p>
                <h2
                  id="checkout-address-heading"
                  className="mt-1 font-serif text-2xl font-semibold text-aubergine sm:text-3xl"
                >
                  Delivery Address
                </h2>
              </div>

              {addressFormMode === "closed" ? (
                <div className="flex items-center gap-3">
                  <Link
                    href="/account/addresses"
                    className="text-xs font-medium text-charcoal/65 underline underline-offset-4 hover:text-aubergine"
                  >
                    Manage All
                  </Link>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingAddress(null);
                      setAddressFormMode("create");
                      setOrderError(null);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Address</span>
                  </Button>
                </div>
              ) : null}
            </div>

            {addressFormMode !== "closed" ? (
              <div className="mt-6">
                <AddressForm
                  mode={addressFormMode === "edit" ? "edit" : "create"}
                  initialAddress={
                    addressFormMode === "edit" && editingAddress
                      ? editingAddress
                      : undefined
                  }
                  defaultRecipient={{
                    fullName: user.fullName,
                    phoneNumber: user.phone,
                  }}
                  returnTo="/checkout"
                  onSaved={(savedAddr) => {
                    setAddressFormMode("closed");
                    setEditingAddress(null);
                    setOrderError(null);
                    idempotencyKeyRef.current = createIdempotencyKey();
                    void loadCheckoutSession(savedAddr.id);
                  }}
                  onCancel={
                    addresses.length > 0
                      ? () => {
                          setAddressFormMode("closed");
                          setEditingAddress(null);
                        }
                      : undefined
                  }
                />
              </div>
            ) : addresses.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-blush/55 bg-peach/35 p-6 text-center">
                <p className="text-sm text-charcoal/80">
                  No delivery address saved yet. Please add an Indian delivery
                  address to continue.
                </p>
                <Button
                  type="button"
                  size="md"
                  className="mt-4"
                  onClick={() => setAddressFormMode("create")}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Delivery Address</span>
                </Button>
              </div>
            ) : (
              <div
                role="radiogroup"
                aria-label="Select a delivery address"
                className="mt-6 grid grid-cols-1 gap-4"
              >
                {addresses.map((address) => {
                  const Icon = TYPE_ICONS[address.addressType] ?? MapPin;
                  const isSelected = selectedAddressId === address.id;

                  return (
                    <div
                      key={address.id}
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={0}
                      onClick={() => {
                        setSelectedAddressId(address.id);
                        setOrderError(null);
                        idempotencyKeyRef.current = createIdempotencyKey();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedAddressId(address.id);
                          setOrderError(null);
                          idempotencyKeyRef.current = createIdempotencyKey();
                        }
                      }}
                      className={cn(
                        "flex cursor-pointer flex-col justify-between rounded-2xl border p-5 transition-all focus:outline-none",
                        isSelected
                          ? "border-plum bg-peach/45 ring-1 ring-plum"
                          : "border-blush/65 bg-ivory hover:border-plum/55",
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span
                            className={cn(
                              "mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border",
                              isSelected
                                ? "border-plum bg-plum"
                                : "border-charcoal/35 bg-ivory",
                            )}
                          >
                            {isSelected ? (
                              <span className="h-1.5 w-1.5 rounded-full bg-ivory" />
                            ) : null}
                          </span>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-xl font-semibold text-aubergine">
                                {address.fullName}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-ivory px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-plum uppercase">
                                <Icon className="h-3 w-3" />
                                {address.addressType}
                              </span>
                              {address.isDefault ? (
                                <span className="rounded-full bg-plum px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-ivory uppercase">
                                  Default
                                </span>
                              ) : null}
                            </div>

                            <p className="mt-1.5 text-sm leading-relaxed text-charcoal/80">
                              {address.houseNumberOrBuilding},{" "}
                              {address.locality}
                              {address.landmark
                                ? `, Near ${address.landmark}`
                                : ""}
                            </p>
                            <p className="text-sm font-medium text-charcoal">
                              {address.city}, {address.state} –{" "}
                              {address.pincode}
                            </p>
                            <p className="mt-1 text-xs text-charcoal/70">
                              Mobile: +91 {address.phoneNumber}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingAddress(address);
                            setAddressFormMode("edit");
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-blush/70 bg-ivory px-3 py-1 text-xs font-medium text-plum transition-colors hover:border-plum hover:text-aubergine cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* SECTION C: PAYMENT METHOD (CASH ON DELIVERY ONLY) */}
          <section
            aria-labelledby="checkout-payment-heading"
            className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8"
          >
            <p className="text-[11px] font-semibold tracking-[0.16em] text-plum uppercase">
              Step 2 of 2
            </p>
            <h2
              id="checkout-payment-heading"
              className="mt-1 font-serif text-2xl font-semibold text-aubergine sm:text-3xl"
            >
              Payment Method
            </h2>

            <div
              role="radiogroup"
              aria-label="Payment method"
              className="mt-5"
            >
              <div
                role="radio"
                aria-checked="true"
                className="rounded-2xl border border-plum bg-peach/45 p-5 ring-1 ring-plum"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-plum bg-plum">
                      <span className="h-1.5 w-1.5 rounded-full bg-ivory" />
                    </span>
                    <div className="flex items-center gap-2.5">
                      <Banknote className="h-5 w-5 text-plum" />
                      <span className="font-serif text-xl font-semibold text-aubergine">
                        {paymentMethod.label}
                      </span>
                    </div>
                  </div>

                  <span className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-aubergine">
                    Payable on Delivery: {formatINR(finalPayable)}
                  </span>
                </div>

                <p className="mt-3 pl-7 text-xs leading-relaxed text-charcoal/80">
                  {paymentMethod.instructions} Please keep{" "}
                  <strong className="font-semibold text-aubergine">
                    {formatINR(finalPayable)}
                  </strong>{" "}
                  ready upon doorstep arrival.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: SECTION B — SERVER-VALIDATED ORDER SUMMARY */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-3xl border border-blush/65 bg-ivory p-6 shadow-sm sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-plum uppercase">
                Verified Bag Summary
              </p>
              <Link
                href="/cart"
                className="text-xs font-medium text-plum underline underline-offset-4 hover:text-aubergine"
              >
                Edit Bag ({summary.itemCount})
              </Link>
            </div>

            <h2 className="mt-2 font-serif text-3xl font-semibold text-aubergine">
              Order Summary
            </h2>

            {/* Line Items */}
            <ul className="mt-5 max-h-96 divide-y divide-blush/40 overflow-y-auto pr-1">
              {cart.items.map((item) => {
                const lineSubtotal =
                  item.lineSubtotal ?? item.price * item.quantity;

                return (
                  <li key={item.key} className="flex gap-3.5 py-4 first:pt-0">
                    <Link
                      href={`/product/${item.slug}`}
                      className="relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-xl border border-silver/65 bg-peach/40"
                    >
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        unoptimized={isDev}
                        sizes="64px"
                        className="object-cover object-top"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/product/${item.slug}`}
                        className="line-clamp-1 font-serif text-lg font-medium text-aubergine hover:text-plum"
                      >
                        {item.name}
                      </Link>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-charcoal/70">
                        <span>Size: {item.size}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span>{item.color}</span>
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-xs text-charcoal/75">
                        <span>
                          {formatINR(item.price)} × {item.quantity}
                        </span>
                        <span className="font-semibold text-aubergine">
                          {formatINR(lineSubtotal)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Optional Coupon Code */}
            <div className="mt-5 border-t border-blush/50 pt-5">
              <label
                htmlFor="checkout-coupon-code"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-plum uppercase"
              >
                Promo / Coupon Code
              </label>
              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-sage/65 bg-sage/20 px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-aubergine">
                      {appliedCoupon.code} (−
                      {formatINR(couponDiscount)})
                    </p>
                    <p className="text-[11px] text-charcoal/70">
                      {appliedCoupon.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput("");
                      setCouponError(null);
                      idempotencyKeyRef.current = createIdempotencyKey();
                    }}
                    className="font-semibold text-plum underline underline-offset-4 hover:text-aubergine cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="checkout-coupon-code"
                    type="text"
                    value={couponInput}
                    disabled={applyingCoupon}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase());
                      if (couponError) setCouponError(null);
                    }}
                    placeholder="Enter code (optional)"
                    className="min-w-0 flex-1 rounded-xl border border-blush/75 bg-ivory px-3.5 py-2 text-xs font-medium text-charcoal uppercase placeholder:normal-case placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={applyingCoupon || !couponInput.trim()}
                    onClick={() => void handleApplyCoupon()}
                    className="shrink-0"
                  >
                    {applyingCoupon ? "Checking..." : "Apply"}
                  </Button>
                </div>
              )}
              {couponError ? (
                <p className="mt-1.5 text-xs text-error">{couponError}</p>
              ) : null}
            </div>

            {loyaltyBalance > 0 ? (
              <div className="mt-4 border-t border-blush/50 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Gift className="h-3.5 w-3.5 text-plum" />
                    <span className="font-semibold text-aubergine">
                      Loyalty Balance: {loyaltyBalance} pts (₹{loyaltyBalance})
                    </span>
                  </div>
                  {redeemPointsApplied > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleLoyaltyPoints(false)}
                      className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-aubergine cursor-pointer"
                    >
                      Remove ({redeemPointsApplied} pts)
                    </button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        loyaltyLoading || loyaltyBalance < minRedeemPoints
                      }
                      onClick={() => void handleToggleLoyaltyPoints(true)}
                    >
                      {loyaltyLoading
                        ? "Applying..."
                        : loyaltyBalance < minRedeemPoints
                          ? `Min ${minRedeemPoints} pts`
                          : "Use Points"}
                    </Button>
                  )}
                </div>
                {loyaltyError ? (
                  <p className="mt-1.5 text-xs text-error">{loyaltyError}</p>
                ) : null}
              </div>
            ) : null}

            {/* Totals Breakdown */}
            <dl className="mt-5 space-y-3 border-t border-blush/50 pt-5 text-sm">
              {summary.discountTotal > 0 ? (
                <>
                  <div className="flex items-center justify-between text-charcoal/70">
                    <dt>Total MRP</dt>
                    <dd>{formatINR(summary.mrpTotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-charcoal/70">Collection Discount</dt>
                    <dd className="font-medium text-plum">
                      −{formatINR(summary.discountTotal)}
                    </dd>
                  </div>
                </>
              ) : null}

              <div className="flex items-center justify-between">
                <dt className="text-charcoal/75">Subtotal</dt>
                <dd className="font-semibold text-charcoal">
                  {formatINR(summary.subtotal)}
                </dd>
              </div>

              {couponDiscount > 0 && appliedCoupon ? (
                <div className="flex items-center justify-between">
                  <dt className="text-charcoal/75">
                    Coupon ({appliedCoupon.code})
                  </dt>
                  <dd className="font-semibold text-plum">
                    −{formatINR(couponDiscount)}
                  </dd>
                </div>
              ) : null}

              {effectiveLoyaltyDiscount > 0 ? (
                <div className="flex items-center justify-between">
                  <dt className="text-charcoal/75">
                    Loyalty Points ({redeemPointsApplied} pts)
                  </dt>
                  <dd className="font-semibold text-plum">
                    −{formatINR(effectiveLoyaltyDiscount)}
                  </dd>
                </div>
              ) : null}

              <div className="flex items-center justify-between">
                <dt className="text-charcoal/75">Pan-India Delivery</dt>
                <dd className="font-medium text-plum">
                  {effectiveShipping === 0
                    ? "Complimentary"
                    : formatINR(effectiveShipping)}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-charcoal/75">Payment Method</dt>
                <dd className="rounded-full bg-peach px-2.5 py-0.5 text-xs font-medium text-aubergine">
                  Cash on Delivery
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-baseline justify-between border-t border-blush/50 pt-5">
              <span className="text-xs font-semibold tracking-wider text-charcoal/80 uppercase">
                Final Payable Amount
              </span>
              <span className="font-serif text-3xl font-semibold text-aubergine">
                {formatINR(finalPayable)}
              </span>
            </div>
            <p className="mt-1 text-xs text-charcoal/60">
              Inclusive of all applicable GST.
            </p>

            {/* Order Placement Error Feedback */}
            {orderError ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-error/35 bg-error/8 p-4 text-xs leading-relaxed text-error"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{orderError}</span>
              </div>
            ) : null}

            {/* Primary Checkout Action */}
            <Button
              type="button"
              size="lg"
              fullWidth
              disabled={
                placingOrder ||
                !selectedAddressId ||
                addressFormMode !== "closed"
              }
              onClick={() => void handlePlaceOrder()}
              className="mt-6"
            >
              {placingOrder ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Placing Your Order...</span>
                </>
              ) : (
                <span>Place Cash on Delivery Order</span>
              )}
            </Button>

            {!selectedAddressId && addressFormMode === "closed" ? (
              <p className="mt-2.5 text-center text-xs text-caramel">
                Select or add a delivery address to continue.
              </p>
            ) : null}

            <Link
              href="/shop"
              className={buttonClasses({
                variant: "outline",
                size: "md",
                fullWidth: true,
                className: "mt-3",
              })}
            >
              Continue Shopping
            </Link>

            <div className="mt-5 flex items-start gap-2.5 border-t border-blush/40 pt-4 text-[11px] leading-relaxed text-charcoal/70">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
              <span>
                Prices, stock limits, and delivery address ownership are
                verified on the server before order submission.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
