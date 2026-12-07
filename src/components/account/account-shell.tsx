"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Gift,
  Heart,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  Settings,
  User,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import type { PublicUser } from "@/types/auth";

const ACCOUNT_NAV = [
  {
    label: "Overview",
    href: "/account",
    icon: User,
    iconBg: "bg-[#E8F5FC] text-[#1677BB]",
    activeBg: "border-[#2399DC] bg-[#2399DC] text-white",
  },
  {
    label: "Profile",
    href: "/account/profile",
    icon: Settings,
    iconBg: "bg-[#E8F5FC] text-[#2399DC]",
    activeBg: "border-[#1677BB] bg-[#1677BB] text-white",
  },
  {
    label: "Orders",
    href: "/account/orders",
    icon: Package,
    iconBg: "bg-[#ECFDF5] text-[#047857]",
    activeBg: "border-[#10B981] bg-[#10B981] text-white",
  },
  {
    label: "Returns & Exchanges",
    href: "/account/returns",
    icon: RotateCcw,
    iconBg: "bg-[#FCE7E8] text-[#EF3D45]",
    activeBg: "border-[#EF3D45] bg-[#EF3D45] text-white",
  },
  {
    label: "Rewards & Points",
    href: "/account/loyalty",
    icon: Gift,
    iconBg: "bg-[#FFF5C7] text-[#B45309]",
    activeBg: "border-[#FFD52E] bg-[#FFD52E] text-[#242424]",
  },
  {
    label: "Addresses",
    href: "/account/addresses",
    icon: MapPin,
    iconBg: "bg-[#FFF5C7] text-[#B45309]",
    activeBg: "border-[#FFD52E] bg-[#FFD52E] text-[#242424]",
  },
  {
    label: "Notifications",
    href: "/account/notifications",
    icon: Bell,
    iconBg: "bg-[#E8F5FC] text-[#1677BB]",
    activeBg: "border-[#2399DC] bg-[#2399DC] text-white",
  },
  {
    label: "Wishlist",
    href: "/wishlist",
    icon: Heart,
    iconBg: "bg-[#FCE7E8] text-[#EF3D45]",
    activeBg: "border-[#EF3D45] bg-[#EF3D45] text-white",
  },
];

interface AccountShellProps {
  user: PublicUser;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AccountShell({
  user,
  title,
  subtitle,
  children,
}: AccountShellProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const memberSince = new Date(user.createdAt).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout({ redirectTo: "/" });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="bg-[#F4F8FB] min-h-[72vh]">
      <section className="relative overflow-hidden bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full bg-[#FFD52E]/25 blur-2xl"
        />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
          <div>
            <span className="inline-block rounded-full bg-[#FFD52E] px-3 py-0.5 text-[10px] font-extrabold tracking-[0.16em] text-[#242424] uppercase">
              Member · Since {memberSince}
            </span>
            <h1 className="mt-1.5 font-serif text-3xl font-bold text-white sm:text-4xl">
              {title}
            </h1>
            <p className="mt-1 text-xs text-[#E8F5FC] sm:text-sm">{subtitle}</p>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/15 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-xs transition-colors hover:border-[#EF3D45] hover:bg-[#EF3D45] disabled:opacity-60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]"
        />
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          <aside className="lg:col-span-3" aria-label="Account navigation">
            <nav className="flex flex-row gap-2 overflow-x-auto rounded-2xl border-2 border-[#DCEEF9] bg-white p-2 shadow-xs pb-2 lg:flex-col lg:p-2.5">
              {ACCOUNT_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/account" &&
                    item.href !== "/wishlist" &&
                    pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                      active
                        ? `${item.activeBg} shadow-xs`
                        : "border-transparent bg-white text-[#242424] hover:bg-[#F4F8FB]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors",
                        active ? "bg-white/25 text-current" : item.iconBg,
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-5 hidden overflow-hidden rounded-2xl border-2 border-[#BDE3FA] bg-white text-xs shadow-xs lg:block">
              <div className="h-1 w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]" />
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFD52E] text-xs font-extrabold text-[#242424]">
                    {initials || "UT"}
                  </span>
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-[#047857] uppercase">
                      Verified Session
                    </span>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-[#242424]">
                      {user.fullName}
                    </p>
                  </div>
                </div>
                <div className="mt-3 space-y-0.5 border-t border-[#DCEEF9] pt-2.5 text-[11px] text-[#526071]">
                  <p className="truncate">{user.email}</p>
                  <p>+91 {user.phone}</p>
                </div>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-9">{children}</div>
        </div>
      </div>
    </div>
  );
}
