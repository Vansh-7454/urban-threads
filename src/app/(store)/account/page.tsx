import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Heart,
  MapPin,
  Package,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { buttonClasses } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth";
import { listCustomerAddressesSafe } from "@/lib/services/addresses";
import { listCustomerOrdersSafe } from "@/lib/services/orders";
import { formatINR } from "@/lib/utils";
import { ORDER_STATUS_LABELS } from "@/types/order";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your URBAN THREADS profile, orders, and saved addresses.",
};

export default async function AccountPage() {
  const user = await requireAuth("/account");
  const [savedAddresses, recentOrders] = await Promise.all([
    listCustomerAddressesSafe(user.id),
    listCustomerOrdersSafe(user.id, 5),
  ]);
  const defaultAddress =
    savedAddresses.find((addr) => addr.isDefault) ?? savedAddresses[0] ?? null;
  const latestOrder = recentOrders[0] ?? null;

  const memberSince = new Date(user.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const lastLogin = user.lastLoginAt
    ? new Date(user.lastLoginAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Today";

  const isAdmin = user.role === "admin" || user.role === "super_admin";

  return (
    <AccountShell
      user={user}
      title={`Welcome, ${user.firstName}`}
      subtitle="Manage your personal profile, wishlist, delivery addresses, and order history."
    >
      <div className="space-y-8">
        {/* Direct Admin Shortcut if signed in as Store Admin / Super Admin */}
        {isAdmin ? (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] p-6 text-white shadow-md">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFD52E] text-[#242424] shadow-xs">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#FFD52E] uppercase">
                  Administrator Access Active
                </p>
                <h2 className="mt-0.5 font-serif text-xl font-bold text-white sm:text-2xl">
                  {user.role === "super_admin"
                    ? "Platform & Store Admin Consoles"
                    : "Open Store Admin Dashboard"}
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#1677BB] shadow-sm transition-colors hover:bg-[#FFD52E] hover:text-[#242424]"
              >
                <span>Store Admin</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {user.role === "super_admin" ? (
                <Link
                  href="/platform"
                  className="inline-flex items-center gap-2 rounded-full bg-[#FFD52E] px-5 py-2.5 text-xs font-extrabold text-[#242424] shadow-sm transition-colors hover:bg-white"
                >
                  <span>SaaS Platform</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Profile Identity Card */}
        <section className="overflow-hidden rounded-3xl border-2 border-[#BDE3FA] bg-white shadow-xs">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]" />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#E8F5FC] px-3 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#1677BB] uppercase">
                  Account Identity
                </span>
                <h2 className="mt-2 font-serif text-2xl font-bold text-[#242424] sm:text-3xl">
                  Profile Details
                </h2>
              </div>

              <Link
                href="/account/profile"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </Link>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#DCEEF9] pt-6 text-sm sm:grid-cols-2">
              <div className="rounded-2xl bg-[#F8FBFE] p-3.5 border border-[#DCEEF9]">
                <dt className="text-[11px] font-bold tracking-[0.1em] text-[#526071] uppercase">
                  Full Name
                </dt>
                <dd className="mt-1 font-bold text-[#242424]">{user.fullName}</dd>
              </div>
              <div className="rounded-2xl bg-[#F8FBFE] p-3.5 border border-[#DCEEF9]">
                <dt className="text-[11px] font-bold tracking-[0.1em] text-[#526071] uppercase">
                  Email Address
                </dt>
                <dd className="mt-1 font-bold text-[#242424]">{user.email}</dd>
              </div>
              <div className="rounded-2xl bg-[#F8FBFE] p-3.5 border border-[#DCEEF9]">
                <dt className="text-[11px] font-bold tracking-[0.1em] text-[#526071] uppercase">
                  Mobile Number (India)
                </dt>
                <dd className="mt-1 font-bold text-[#242424]">
                  +91 {user.phone}
                </dd>
              </div>
              <div className="rounded-2xl bg-[#F8FBFE] p-3.5 border border-[#DCEEF9]">
                <dt className="text-[11px] font-bold tracking-[0.1em] text-[#526071] uppercase">
                  Member Since
                </dt>
                <dd className="mt-1 font-bold text-[#242424]">
                  {memberSince} · Last active {lastLogin}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Multi-Colour Quick Navigation Cards */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Sky Blue Orders Card */}
          <section className="flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#9BD6F7] bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#2399DC]">
            <div>
              <div className="h-1.5 w-16 rounded-full bg-[#2399DC] mb-4" />
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2399DC] text-white shadow-xs">
                <Package className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-serif text-2xl font-bold text-[#242424]">
                Orders ({recentOrders.length})
              </h3>
              {latestOrder ? (
                <p className="mt-2 text-xs leading-relaxed text-[#526071]">
                  Latest: <strong className="text-[#242424]">{latestOrder.orderNumber}</strong> ·{" "}
                  {ORDER_STATUS_LABELS[latestOrder.orderStatus]} (
                  {formatINR(latestOrder.totalAmount)})
                </p>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#526071]">
                  No orders placed yet. Your Cash on Delivery orders will appear
                  here once placed.
                </p>
              )}
            </div>
            <Link
              href="/account/orders"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-[0.1em] text-[#1677BB] uppercase hover:underline"
            >
              <span>View Order History</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Sunshine Yellow Addresses Card */}
          <section className="flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#FFE373] bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#EAB308]">
            <div>
              <div className="h-1.5 w-16 rounded-full bg-[#FFD52E] mb-4" />
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFD52E] text-[#242424] shadow-xs">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-serif text-2xl font-bold text-[#242424]">
                Addresses ({savedAddresses.length})
              </h3>
              {defaultAddress ? (
                <p className="mt-2 text-xs leading-relaxed text-[#526071]">
                  Default ({defaultAddress.addressType}):{" "}
                  {defaultAddress.locality}, {defaultAddress.city},{" "}
                  {defaultAddress.state} – {defaultAddress.pincode}
                </p>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#526071]">
                  No saved addresses yet. Add your home or office delivery
                  address for seamless checkout.
                </p>
              )}
            </div>
            <Link
              href="/account/addresses"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-[0.1em] text-[#242424] uppercase hover:text-[#1677BB]"
            >
              <span>Manage Addresses</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#EF3D45]" />
            </Link>
          </section>

          {/* Vibrant Red Wishlist Card */}
          <section className="flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#FAC1C4] bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#EF3D45]">
            <div>
              <div className="h-1.5 w-16 rounded-full bg-[#EF3D45] mb-4" />
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EF3D45] text-white shadow-xs">
                <Heart className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-serif text-2xl font-bold text-[#242424]">
                Saved Wishlist
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#526071]">
                Revisit your saved linen shirts, silhouettes, and seasonal
                layers anytime.
              </p>
            </div>
            <Link
              href="/wishlist"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-[0.1em] text-[#EF3D45] uppercase hover:underline"
            >
              <span>Open Wishlist</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>

        {/* Notifications & Communication Preferences Strip (Emerald Mint) */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-[#A7F3D0] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#10B981] text-white shadow-xs">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-[#242424]">
                Order Alerts &amp; Email Preferences
              </h3>
              <p className="mt-0.5 text-xs text-[#526071]">
                Track dispatch updates in-app and control optional promotional
                emails separately from transactional receipts.
              </p>
            </div>
          </div>

          <Link
            href="/account/notifications"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-4 py-2 text-xs font-extrabold text-[#047857] transition-colors hover:bg-[#10B981] hover:text-white"
          >
            <span>Manage Preferences</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>
    </AccountShell>
  );
}
