"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  ChevronDown,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { DesktopNav } from "@/components/layout/desktop-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SearchBar } from "@/components/layout/search-bar";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CustomerNotificationBell } from "@/components/notifications/customer-notification-bell";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useAuth } from "@/context/auth-context";
import { useStore } from "@/context/store-context";

interface HeaderProps {
  announcementText?: string;
}

export function Header({ announcementText }: HeaderProps = {}) {
  const pathname = usePathname();
  const { cartCount, wishlistCount, hydrated, setCartDrawerOpen } = useStore();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const isHomeHero = pathname === "/";
  const isOverlay = isHomeHero && !scrolled && !searchOpen;

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountMenuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    setAccountMenuOpen(false);
    try {
      await logout({ redirectTo: "/" });
    } finally {
      setSigningOut(false);
    }
  }

  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : "";

  return (
    <>
      <header
        className={`${
          isHomeHero ? "fixed inset-x-0 top-0" : "sticky top-0"
        } z-40 transition-all duration-200 ${
          isOverlay
            ? "border-b border-transparent bg-gradient-to-b from-[#118CE0]/30 to-transparent text-white"
            : scrolled
              ? "border-b border-[#D6E4F0] bg-white/95 text-[#242424] shadow-md backdrop-blur-md"
              : "border-b border-[#DCEEF9] bg-white text-[#242424]"
        }`}
      >
        {!isOverlay ? <AnnouncementBar text={announcementText} /> : null}

        <div className="relative">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-[76px] sm:gap-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className={`shrink-0 rounded-full p-1.5 transition-colors sm:p-2 lg:hidden cursor-pointer ${
                  isOverlay
                    ? "text-white hover:bg-white/15"
                    : "text-[#242424] hover:bg-[#E8F5FC]"
                }`}
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link
                href="/"
                aria-label="Urban Threads Home"
                className="transition-opacity hover:opacity-90"
              >
                <BrandLogo theme={isOverlay ? "light" : "dark"} />
              </Link>
            </div>

            <DesktopNav overlay={isOverlay} />

            <div
              className={`flex shrink-0 items-center gap-0.5 sm:gap-1.5 ${
                isOverlay
                  ? "rounded-full border border-white/40 bg-[#168AD8]/60 px-1.5 py-1 shadow-sm backdrop-blur-md sm:px-2"
                  : ""
              }`}
            >
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label={searchOpen ? "Close search" : "Open search"}
                aria-expanded={searchOpen}
                className={`rounded-full p-1.5 transition-colors sm:p-2 cursor-pointer ${
                  isOverlay
                    ? "text-white hover:bg-white/15"
                    : "text-[#242424] hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                }`}
              >
                {searchOpen ? (
                  <X className="h-[18px] w-[18px]" />
                ) : (
                  <Search className="h-[18px] w-[18px]" />
                )}
              </button>

              {user ? (
                <div className="hidden sm:block">
                  <CustomerNotificationBell />
                </div>
              ) : null}

              {user ? (
                <div ref={accountMenuRef} className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    aria-label="Account menu"
                    className={`inline-flex items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1 transition-colors cursor-pointer ${
                      isOverlay
                        ? "border-white/30 bg-white/15 text-white hover:bg-white/25"
                        : "border-[#D6E4F0] bg-[#E8F5FC]/70 text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]"
                    }`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFD52E] text-[10px] font-extrabold tracking-wider text-[#242424]">
                      {initials || "UT"}
                    </span>
                    <span className="max-w-[92px] truncate text-xs font-bold">
                      {user.firstName}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isOverlay ? "text-white" : "text-[#1677BB]"
                      } ${accountMenuOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  <AnimatePresence>
                    {accountMenuOpen ? (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        role="menu"
                        className="absolute right-0 mt-2.5 w-64 overflow-hidden rounded-2xl border border-[#D6E4F0] bg-white shadow-xl"
                      >
                        <div className="border-b border-[#E2E8F0] bg-[#E8F5FC] px-4 py-3.5">
                          <p className="truncate font-serif text-base font-bold text-[#242424]">
                            {user.fullName}
                          </p>
                          <p className="truncate text-xs text-[#526071]">
                            {user.email}
                          </p>
                        </div>

                        <div className="p-1.5 text-sm">
                          {(user.role === "admin" || user.role === "super_admin") ? (
                            <Link
                              href={user.role === "super_admin" ? "/platform" : "/admin"}
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="mb-1 flex items-center gap-2.5 rounded-xl bg-[#2399DC] px-3 py-2 font-semibold text-white transition-colors hover:bg-[#1677BB]"
                            >
                              <ShieldCheck className="h-4 w-4" />
                              <span>
                                {user.role === "super_admin"
                                  ? "Platform SaaS Console"
                                  : "Studio Admin Console"}
                              </span>
                            </Link>
                          ) : null}
                          <Link
                            href="/account"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                          >
                            <User className="h-4 w-4 text-[#2399DC]" />
                            <span>Account Overview</span>
                          </Link>
                          <Link
                            href="/account/profile"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                          >
                            <Settings className="h-4 w-4 text-[#2399DC]" />
                            <span>Profile Details</span>
                          </Link>
                          <Link
                            href="/account/orders"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                          >
                            <Package className="h-4 w-4 text-[#2399DC]" />
                            <span>Order History</span>
                          </Link>
                          <Link
                            href="/account/addresses"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                          >
                            <MapPin className="h-4 w-4 text-[#2399DC]" />
                            <span>Saved Addresses</span>
                          </Link>
                          <Link
                            href="/account/notifications"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#E8F5FC] hover:text-[#1677BB]"
                          >
                            <Bell className="h-4 w-4 text-[#2399DC]" />
                            <span>Notifications &amp; Preferences</span>
                          </Link>
                          <Link
                            href="/wishlist"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#242424] transition-colors hover:bg-[#FCE7E8]/60 hover:text-[#EF3D45]"
                          >
                            <Heart className="h-4 w-4 text-[#EF3D45]" />
                            <span>Saved Wishlist</span>
                          </Link>
                        </div>

                        <div className="border-t border-[#E2E8F0] p-1.5">
                          <button
                            type="button"
                            role="menuitem"
                            disabled={signingOut}
                            onClick={() => void handleSignOut()}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#EF3D45] transition-colors hover:bg-[#FCE7E8] disabled:opacity-60 cursor-pointer"
                          >
                            <LogOut className="h-4 w-4" />
                            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                          </button>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  href="/login"
                  aria-label="Sign in to account"
                  className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors sm:inline-flex ${
                    isOverlay
                      ? "border-white/30 bg-white/15 text-white hover:bg-white hover:text-[#1677BB]"
                      : "border-[#D6E4F0] bg-[#E8F5FC]/70 text-[#1677BB] hover:bg-[#2399DC] hover:text-white"
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </Link>
              )}

              <Link
                href="/wishlist"
                aria-label={`Wishlist (${hydrated ? wishlistCount : 0} items)`}
                className={`relative rounded-full p-2 transition-colors ${
                  isOverlay
                    ? "text-white hover:bg-white/15"
                    : "text-[#242424] hover:bg-[#FCE7E8] hover:text-[#EF3D45]"
                }`}
              >
                <Heart className="h-[18px] w-[18px]" />
                {hydrated && wishlistCount > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF3D45] px-1 text-[10px] font-bold text-white">
                    {wishlistCount}
                  </span>
                ) : null}
              </Link>

              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                aria-label={`Shopping bag (${hydrated ? cartCount : 0} items)`}
                className={`relative rounded-full p-2 shadow-2xs transition-colors cursor-pointer ${
                  isOverlay
                    ? "bg-white/15 text-white ring-1 ring-white/25 hover:bg-[#FFD52E] hover:text-[#242424]"
                    : "bg-[#FFD52E] text-[#242424] hover:bg-[#F5C518]"
                }`}
              >
                <ShoppingBag className="h-[18px] w-[18px]" />
                {hydrated && cartCount > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#EF3D45] px-1 text-[10px] font-extrabold text-white shadow-xs">
                    {cartCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          {/* Signature Multi-Colour Brand Ribbon on Non-Overlay Header */}
          {!isOverlay ? (
            <div
              aria-hidden="true"
              className="h-[3px] w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]"
            />
          ) : null}

          <AnimatePresence>
            {searchOpen ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden border-t border-[#E2E8F0] bg-[#E8F5FC]/65"
              >
                <div className="mx-auto max-w-3xl px-4 py-3.5 sm:px-6">
                  <SearchBar autoFocus onResultSelect={() => setSearchOpen(false)} />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </header>

      <MobileNav
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        cartCount={hydrated ? cartCount : 0}
        wishlistCount={hydrated ? wishlistCount : 0}
      />

      <CartDrawer />
    </>
  );
}
