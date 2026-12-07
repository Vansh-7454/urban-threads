"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Building2,
  FileText,
  Layers,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import type { PublicUser } from "@/types/auth";

const PLATFORM_NAV_ITEMS = [
  { label: "Stores & Onboarding", href: "/platform", icon: Building2, exact: true },
  { label: "SaaS Plans & Limits", href: "/platform/plans", icon: Layers },
  { label: "Audit Logs", href: "/platform/audit-logs", icon: FileText },
  { label: "Health & Retries", href: "/platform/reliability", icon: Activity },
];

interface PlatformShellProps {
  superAdmin: PublicUser;
  children: ReactNode;
}

export function PlatformShell({ superAdmin, children }: PlatformShellProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout({ redirectTo: "/admin/login" });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F4F8FB] text-[#242424]">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-[#1677BB]/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      ) : null}

      <aside
        aria-label="Platform SaaS navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1677BB] text-white transition-transform duration-200 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/15 px-5">
          <Link
            href="/platform"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5"
          >
            <BrandLogo variant="monogram" theme="light" />
            <div className="flex flex-col leading-tight">
              <span className="text-base font-extrabold tracking-wide text-white">
                URBAN THREADS
              </span>
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#FFD52E] uppercase">
                SaaS Super Admin
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-ivory/75 hover:bg-ivory/10 lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {PLATFORM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-white text-[#1677BB] font-bold shadow-xs"
                    : "text-white/85 hover:bg-white/12 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-ivory/12 p-4">
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plum text-xs font-semibold text-ivory">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ivory">
                {superAdmin.fullName}
              </p>
              <p className="truncate text-[11px] text-ivory/65">
                {superAdmin.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ivory/20 bg-ivory/8 px-3 py-2 text-xs font-medium text-ivory transition-colors hover:bg-ivory/16 disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-sand" />
            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-blush/55 bg-ivory/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open platform menu"
              className="rounded-xl border border-blush/65 p-2 text-charcoal hover:bg-peach lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              Multi-Tenant SaaS Control Plane
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-full border border-blush/75 bg-ivory px-3.5 py-1.5 text-xs font-medium text-charcoal hover:border-plum hover:text-aubergine"
            >
              <span>Flagship Store Admin</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-full border border-blush/75 bg-ivory px-3.5 py-1.5 text-xs font-medium text-charcoal hover:border-plum hover:text-aubergine"
            >
              <span>Storefront</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-5 sm:p-8 lg:p-10">
          {children}
        </main>
      </div>
    </div>
  );
}
