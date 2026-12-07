"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Heart,
  LogOut,
  MapPin,
  Package,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { SearchBar } from "@/components/layout/search-bar";
import { useAuth } from "@/context/auth-context";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  cartCount: number;
  wishlistCount: number;
}

const MOBILE_SECTIONS = [
  { label: "Shop All Collection", href: "/shop", badge: "All" },
  { label: "New Arrivals", href: "/collections/new-arrivals", badge: "New" },
  { label: "Women's Collection", href: "/category/women", badge: "Women" },
  { label: "Men's Collection", href: "/category/men", badge: "Men" },
  { label: "Casual Wear & Tees", href: "/category/t-shirts" },
  { label: "Linen & Oxford Shirts", href: "/category/shirts" },
  { label: "Streetwear & Hoodies", href: "/collections/streetwear" },
  { label: "Outfit Inspiration", href: "/#outfit-inspiration" },
  { label: "Seasonal Sale", href: "/shop?sort=price-asc", highlight: true },
  { label: "Accessories", href: "/category/accessories" },
];

export function MobileNav({
  open,
  onClose,
  cartCount,
  wishlistCount,
}: MobileNavProps) {
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout({ redirectTo: "/" });
      onClose();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 bg-[#242424]/45 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden
          />

          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 left-0 flex w-full max-w-sm flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#E8F5FC]/60 px-5 py-4">
              <Link href="/" onClick={onClose}>
                <BrandLogo theme="dark" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="rounded-full bg-white p-2 text-[#242424] shadow-xs transition-colors hover:bg-[#FFD52E] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[#E2E8F0] px-5 py-4">
              <SearchBar onResultSelect={onClose} />
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-5">
              {user ? (
                <div className="mb-5 rounded-2xl border border-[#D6E4F0] bg-[#E8F5FC] p-4">
                  <p className="text-[11px] font-bold tracking-[0.14em] text-[#1677BB] uppercase">
                    Signed In
                  </p>
                  <p className="mt-1 truncate font-serif text-lg font-bold text-[#242424]">
                    {user.fullName}
                  </p>
                  <p className="truncate text-xs text-[#526071]">{user.email}</p>
                </div>
              ) : null}

              <ul className="space-y-1.5">
                {MOBILE_SECTIONS.map((item) => (
                  <li key={item.href + item.label}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        item.highlight
                          ? "bg-[#FCE7E8] text-[#EF3D45] hover:bg-[#EF3D45] hover:text-white"
                          : "text-[#242424] hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.badge ? (
                        <span className="rounded-full bg-[#FFF5C7] px-2.5 py-0.5 text-[10px] font-bold text-[#242424]">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-2 border-t border-[#E2E8F0] pt-5">
                {user ? (
                  <>
                    {(user.role === "admin" || user.role === "super_admin") ? (
                      <Link
                        href={user.role === "super_admin" ? "/platform" : "/admin"}
                        onClick={onClose}
                        className="flex items-center justify-between rounded-xl bg-[#2399DC] px-3.5 py-2.5 text-sm font-semibold text-white"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Sparkles className="h-4 w-4" />
                          <span>{user.role === "super_admin" ? "Platform SaaS" : "Admin Studio"}</span>
                        </span>
                      </Link>
                    ) : null}
                    <Link
                      href="/account"
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                    >
                      <User className="h-4 w-4 text-[#2399DC]" />
                      <span>My Account</span>
                    </Link>
                    <Link
                      href="/account/orders"
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                    >
                      <Package className="h-4 w-4 text-[#2399DC]" />
                      <span>Order History</span>
                    </Link>
                    <Link
                      href="/account/addresses"
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                    >
                      <MapPin className="h-4 w-4 text-[#2399DC]" />
                      <span>Saved Addresses</span>
                    </Link>
                    <Link
                      href="/account/notifications"
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                    >
                      <Bell className="h-4 w-4 text-[#2399DC]" />
                      <span>Notifications</span>
                    </Link>
                    <Link
                      href="/account/profile"
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                    >
                      <Settings className="h-4 w-4 text-[#2399DC]" />
                      <span>Profile Settings</span>
                    </Link>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/login"
                      onClick={onClose}
                      className="flex items-center justify-center rounded-full border border-[#D6E4F0] bg-[#E8F5FC] py-2.5 text-sm font-semibold text-[#1677BB]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      onClick={onClose}
                      className="flex items-center justify-center rounded-full bg-[#2399DC] py-2.5 text-sm font-semibold text-white"
                    >
                      Register
                    </Link>
                  </div>
                )}

                <Link
                  href="/wishlist"
                  onClick={onClose}
                  className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#FCE7E8]/60"
                >
                  <span className="inline-flex items-center gap-3">
                    <Heart className="h-4 w-4 text-[#EF3D45]" />
                    <span>Saved Wishlist</span>
                  </span>
                  <span className="rounded-full bg-[#FCE7E8] px-2.5 py-0.5 text-xs font-bold text-[#EF3D45]">
                    {wishlistCount}
                  </span>
                </Link>

                <Link
                  href="/cart"
                  onClick={onClose}
                  className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#242424] hover:bg-[#E8F5FC]"
                >
                  <span className="inline-flex items-center gap-3">
                    <ShoppingBag className="h-4 w-4 text-[#2399DC]" />
                    <span>Shopping Bag</span>
                  </span>
                  <span className="rounded-full bg-[#FFD52E] px-2.5 py-0.5 text-xs font-bold text-[#242424]">
                    {cartCount}
                  </span>
                </Link>

                {user ? (
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={() => void handleSignOut()}
                    className="mt-2 flex w-full items-center gap-3 rounded-xl border border-[#FCE7E8] px-3.5 py-2.5 text-left text-sm font-semibold text-[#EF3D45] hover:bg-[#FCE7E8]/50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                  </button>
                ) : null}
              </div>
            </nav>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
