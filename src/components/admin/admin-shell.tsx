"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  CheckCheck,
  FileText,
  FolderTree,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Rocket,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TicketPercent,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useAuth } from "@/context/auth-context";
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
} from "@/lib/notification-sound";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedAdminNotification } from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import type { StoreStatus } from "@/types/saas";

interface AdminNavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  onboardingOnly?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Products", href: "/admin/products", icon: ShoppingBag },
  { label: "Categories", href: "/admin/categories", icon: FolderTree },
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Returns", href: "/admin/returns", icon: RotateCcw },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Discounts & Banners", href: "/admin/coupons", icon: TicketPercent },
  { label: "Sales Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Reviews", href: "/admin/reviews", icon: MessageSquareQuote },
  { label: "Support & FAQs", href: "/admin/support", icon: LifeBuoy },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  {
    label: "Launch Readiness",
    href: "/admin/onboarding",
    icon: Rocket,
    onboardingOnly: true,
  },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: FileText },
  { label: "Store Settings", href: "/admin/settings", icon: Settings },
];

interface AdminShellProps {
  adminUser: PublicUser;
  storeStatus?: StoreStatus;
  children: ReactNode;
}

export function AdminShell({
  adminUser,
  storeStatus = "ACTIVE",
  children,
}: AdminShellProps) {
  const visibleNavItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.onboardingOnly || storeStatus === "ONBOARDING",
  );
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    SerializedAdminNotification[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const notifRef = useRef<HTMLDivElement>(null);
  const initializedNotifRef = useRef(false);
  const lastUnreadNotifRef = useRef(0);
  const lastTopNotifIdRef = useRef<string | null>(null);

  useEffect(() => {
    setSoundEnabled(isNotificationSoundEnabled());
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await res.json()) as ApiResponse<{
        notifications: SerializedAdminNotification[];
        unreadCount: number;
      }>;
      if (res.ok && payload.success) {
        const nextList = payload.data.notifications;
        const nextUnread = payload.data.unreadCount;
        const nextTopId = nextList[0]?.id ?? null;

        if (
          initializedNotifRef.current &&
          nextUnread > 0 &&
          (nextUnread > lastUnreadNotifRef.current ||
            (nextTopId !== null && nextTopId !== lastTopNotifIdRef.current))
        ) {
          playNotificationSound("admin");
        }

        initializedNotifRef.current = true;
        lastUnreadNotifRef.current = nextUnread;
        lastTopNotifIdRef.current = nextTopId;

        setNotifications(nextList);
        setUnreadCount(nextUnread);
      }
    } catch {
      // Ignore background notification polling errors
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [fetchNotifications, pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(event: MouseEvent) {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  async function handleMarkRead(notificationId?: string, markAll?: boolean) {
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          markAll ? { markAll: true } : { notificationId },
        ),
      });
      const payload = (await res.json()) as ApiResponse<{
        notifications: SerializedAdminNotification[];
        unreadCount: number;
      }>;
      if (res.ok && payload.success) {
        setNotifications(payload.data.notifications);
        setUnreadCount(payload.data.unreadCount);
      }
    } catch {
      // Ignore network errors
    }
  }

  function handleQuickSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    if (q.toUpperCase().startsWith("UT-")) {
      router.push(`/admin/orders?search=${encodeURIComponent(q)}`);
    } else {
      router.push(`/admin/products?search=${encodeURIComponent(q)}`);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout({ redirectTo: "/admin/login" });
    } finally {
      setSigningOut(false);
    }
  }

  function isNavItemActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const initials = `${adminUser.firstName.charAt(0)}${adminUser.lastName.charAt(0)}`.toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#F4F8FB] text-[#242424]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-[#1677BB]/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      ) : null}

      {/* Sidebar */}
      <aside
        aria-label="Admin sidebar navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1677BB] text-white transition-transform duration-200 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/15 px-5">
          <Link
            href="/admin"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5"
          >
            <BrandLogo variant="monogram" theme="light" />
            <div className="flex flex-col leading-tight">
              <span className="text-base font-extrabold tracking-wide text-white">
                URBAN THREADS
              </span>
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#FFD52E] uppercase">
                Store Admin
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
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item.href, item.exact);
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
              {initials || "AD"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ivory">
                {adminUser.fullName}
              </p>
              <p className="truncate text-[11px] text-ivory/65">
                {adminUser.email}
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

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#DCEEF9] bg-white/95 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open admin sidebar"
                className="rounded-xl border border-[#DCEEF9] p-2 text-[#242424] hover:bg-[#E8F5FC] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form
                onSubmit={handleQuickSearchSubmit}
                className="relative hidden max-w-md flex-1 sm:block"
              >
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#526071]" />
                <input
                  type="search"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Quick jump: UT- order # or product / SKU..."
                  aria-label="Admin quick search"
                  className="w-full rounded-full border border-[#DCEEF9] bg-[#F4F8FB] py-1.5 pr-4 pl-9 text-xs text-[#242424] placeholder:text-[#526071] focus:border-[#2399DC] focus:bg-white focus:outline-none"
                />
              </form>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Notification Bell */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Store notifications"
                  aria-expanded={notifOpen}
                  className="relative rounded-full border border-[#DCEEF9] bg-[#F4F8FB] p-2 text-[#242424] transition-colors hover:border-[#2399DC] hover:bg-[#E8F5FC] hover:text-[#1677BB] cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#EF3D45] px-1 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border-2 border-[#DCEEF9] bg-white shadow-xl sm:w-96">
                    <div className="flex items-center justify-between border-b border-[#DCEEF9] bg-[#E8F5FC] px-4 py-3">
                      <div>
                        <p className="text-xs font-extrabold text-[#1677BB]">
                          Store Notifications
                        </p>
                        <p className="text-[11px] text-[#526071]">
                          {unreadCount} unread alert{unreadCount === 1 ? "" : "s"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !soundEnabled;
                          setSoundEnabled(next);
                          setNotificationSoundEnabled(next);
                          if (next) playNotificationSound("admin", true);
                        }}
                        title={soundEnabled ? "Mute alert chime" : "Enable alert chime"}
                        aria-label={soundEnabled ? "Mute alert chime" : "Enable alert chime"}
                        className="rounded-full border border-[#BDE3FA] bg-white p-1.5 text-[#1677BB] transition-colors hover:bg-[#2399DC] hover:text-white cursor-pointer"
                      >
                        {soundEnabled ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5 text-[#526071]" />
                        )}
                      </button>

                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(undefined, true)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1677BB] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Mark all read</span>
                        </button>
                      ) : null}
                    </div>

                    <div className="max-h-80 divide-y divide-[#DCEEF9] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-xs text-[#526071]">
                          No store notifications recorded yet. Real order, stock,
                          and customer alerts appear here automatically.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.href}
                            onClick={() => {
                              setNotifOpen(false);
                              if (!n.isRead) {
                                void handleMarkRead(n.id, false);
                              }
                            }}
                            className={cn(
                              "block px-4 py-3 text-xs transition-colors hover:bg-[#F4F8FB]",
                              !n.isRead && "bg-[#E8F5FC]/55",
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-[#242424]">
                                {n.title}
                              </p>
                              {!n.isRead ? (
                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2399DC]" />
                              ) : null}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[#526071]">
                              {n.message}
                            </p>
                            <p className="mt-1 text-[10px] text-[#526071]/70">
                              {new Date(n.createdAt).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </Link>
                        ))
                      )}
                    </div>

                    <div className="border-t border-[#DCEEF9] bg-[#F8FBFE] px-4 py-2.5 text-center">
                      <Link
                        href="/admin/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-bold text-[#1677BB] hover:underline"
                      >
                        View All Alerts &amp; Email Logs →
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>

              {adminUser.role === "super_admin" ? (
                <Link
                  href="/platform"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFD52E] px-3.5 py-1.5 text-xs font-extrabold text-[#242424] transition-colors hover:bg-[#f2c300]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Platform SaaS</span>
                </Link>
              ) : null}

              <Link
                href="/"
                target="_blank"
                className="inline-flex items-center gap-1 rounded-full border border-[#DCEEF9] bg-[#E8F5FC] px-3.5 py-1.5 text-xs font-bold text-[#1677BB] transition-colors hover:bg-[#2399DC] hover:text-white"
              >
                <span>Storefront</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="h-[3px] w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]"
          />
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-5 sm:p-8 lg:p-10">
          {children}
        </main>
      </div>
    </div>
  );
}
