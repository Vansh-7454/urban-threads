"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { CustomerNotificationsListResult } from "@/lib/notifications/customer-notifications";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type {
  SerializedCustomerNotification,
  SerializedNotificationPreferences,
} from "@/types/notification";

interface AccountNotificationsClientProps {
  initialFeed: CustomerNotificationsListResult;
  initialPreferences: SerializedNotificationPreferences;
}

export function AccountNotificationsClient({
  initialFeed,
  initialPreferences,
}: AccountNotificationsClientProps) {
  // Feed state
  const [feed, setFeed] = useState<CustomerNotificationsListResult>(initialFeed);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  // Preferences state
  const [prefs, setPrefs] =
    useState<SerializedNotificationPreferences>(initialPreferences);
  const [promotionalEmails, setPromotionalEmails] = useState(
    initialPreferences.promotionalEmails,
  );
  const [newCollectionAlerts, setNewCollectionAlerts] = useState(
    initialPreferences.newCollectionAlerts,
  );
  const [stockAndWishlistAlerts, setStockAndWishlistAlerts] = useState(
    initialPreferences.stockAndWishlistAlerts,
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefBanner, setPrefBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const loadFeed = useCallback(
    async (params: { page: number; unreadOnly: boolean }) => {
      setFeedLoading(true);
      setFeedError(null);
      try {
        const qs = new URLSearchParams({
          page: String(params.page),
          limit: "15",
          unreadOnly: params.unreadOnly ? "true" : "false",
        });
        const res = await fetch(`/api/notifications?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<CustomerNotificationsListResult>;
        if (!res.ok || !payload.success) {
          setFeedError(
            !payload.success
              ? payload.error.message
              : "Could not load notifications.",
          );
          return;
        }
        setFeed(payload.data);
      } catch {
        setFeedError("Network error while loading notifications.");
      } finally {
        setFeedLoading(false);
      }
    },
    [],
  );

  async function handleMarkSingleRead(item: SerializedCustomerNotification) {
    if (item.isRead) return;
    setMarkingId(item.id);
    try {
      const res = await fetch(`/api/notifications/${item.id}/read`, {
        method: "PATCH",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as ApiResponse<{
        notification: SerializedCustomerNotification;
        unreadCount: number;
      }>;
      if (res.ok && payload.success) {
        setFeed((prev) => ({
          ...prev,
          unreadCount: payload.data.unreadCount,
          notifications: prev.notifications.map((n) =>
            n.id === item.id ? { ...n, isRead: true } : n,
          ),
        }));
      }
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    setFeedError(null);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as ApiResponse<{
        unreadCount: number;
      }>;
      if (!res.ok || !payload.success) {
        setFeedError("Could not mark notifications as read.");
        return;
      }
      await loadFeed({ page: 1, unreadOnly });
    } catch {
      setFeedError("Network error while updating notifications.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleSavePreferences(event: FormEvent) {
    event.preventDefault();
    setSavingPrefs(true);
    setPrefBanner(null);

    try {
      const res = await fetch("/api/account/notification-preferences", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promotionalEmails,
          newCollectionAlerts,
          stockAndWishlistAlerts,
        }),
      });
      const payload = (await res.json()) as ApiResponse<{
        preferences: SerializedNotificationPreferences;
      }>;
      if (!res.ok || !payload.success) {
        setPrefBanner({
          tone: "error",
          text: !payload.success
            ? payload.error.message
            : "Failed to save preferences.",
        });
        return;
      }

      setPrefs(payload.data.preferences);
      setPrefBanner({
        tone: "success",
        text: "Your communication preferences have been updated.",
      });
    } catch {
      setPrefBanner({
        tone: "error",
        text: "Network error while saving preferences.",
      });
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleUnsubscribeAllMarketing() {
    setSavingPrefs(true);
    setPrefBanner(null);
    try {
      const res = await fetch("/api/account/notification-preferences", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unsubscribeAllMarketing: true }),
      });
      const payload = (await res.json()) as ApiResponse<{
        preferences: SerializedNotificationPreferences;
      }>;
      if (!res.ok || !payload.success) {
        setPrefBanner({
          tone: "error",
          text: !payload.success
            ? payload.error.message
            : "Could not unsubscribe right now.",
        });
        return;
      }

      setPrefs(payload.data.preferences);
      setPromotionalEmails(false);
      setNewCollectionAlerts(false);
      setStockAndWishlistAlerts(false);
      setPrefBanner({
        tone: "success",
        text: "You have been unsubscribed from all promotional and marketing emails. Essential order emails remain active.",
      });
    } catch {
      setPrefBanner({
        tone: "error",
        text: "Network error while updating preferences.",
      });
    } finally {
      setSavingPrefs(false);
    }
  }

  const { notifications, unreadCount, pagination } = feed;

  return (
    <div className="space-y-8">
      {/* Communication Preferences Section */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-peach px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-plum uppercase">
              <Sparkles className="h-3 w-3" />
              <span>Communication Consent</span>
            </span>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-aubergine sm:text-3xl">
              Notification Preferences
            </h2>
            <p className="mt-1 text-sm text-charcoal/75">
              Essential order updates remain separate from optional promotional
              messages. Marketing emails are sent only with your explicit
              consent.
            </p>
          </div>
        </div>

        {prefBanner ? (
          <div
            role="status"
            className={cn(
              "mt-5 rounded-2xl border px-4 py-3 text-sm",
              prefBanner.tone === "success"
                ? "border-sage/60 bg-sage/15 text-charcoal"
                : "border-error/40 bg-error/10 text-error",
            )}
          >
            {prefBanner.text}
          </div>
        ) : null}

        <form onSubmit={handleSavePreferences} className="mt-6 space-y-4">
          {/* Mandatory Essential Transactional Block */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blush/60 bg-peach/35 p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aubergine text-ivory">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-aubergine">
                  Essential Transactional Order &amp; Account Emails
                </p>
                <p className="mt-0.5 text-xs text-charcoal/75">
                  Order confirmations, shipping &amp; tracking details, delivery
                  confirmations, cancellations, and password resets.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sage/35 px-3 py-1 text-xs font-semibold text-charcoal">
              <MailCheck className="h-3.5 w-3.5 text-plum" />
              <span>Always On · Required</span>
            </span>
          </div>

          {/* Optional Opt-In Marketing Preferences */}
          <div className="space-y-3 pt-1">
            <label className="flex items-start justify-between gap-4 rounded-2xl border border-blush/55 bg-white p-4 transition-colors hover:border-plum/50 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  Promotional Offers &amp; Seasonal Incentives
                </p>
                <p className="mt-0.5 text-xs text-charcoal/65">
                  Occasional exclusive discount codes and festive showroom
                  events. Unchecked by default until you opt in.
                </p>
              </div>
              <input
                type="checkbox"
                checked={promotionalEmails}
                onChange={(e) => setPromotionalEmails(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-plum"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-2xl border border-blush/55 bg-white p-4 transition-colors hover:border-plum/50 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  New Collection Drops &amp; Editorial Releases
                </p>
                <p className="mt-0.5 text-xs text-charcoal/65">
                  First look at seasonal linen, Supima, and tailored edits.
                </p>
              </div>
              <input
                type="checkbox"
                checked={newCollectionAlerts}
                onChange={(e) => setNewCollectionAlerts(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-plum"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-2xl border border-blush/55 bg-white p-4 transition-colors hover:border-plum/50 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-aubergine">
                  Wishlist &amp; Back-in-Stock Alerts
                </p>
                <p className="mt-0.5 text-xs text-charcoal/65">
                  Notifies you when saved pieces return in your preferred size.
                </p>
              </div>
              <input
                type="checkbox"
                checked={stockAndWishlistAlerts}
                onChange={(e) => setStockAndWishlistAlerts(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-plum"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-blush/40 pt-4">
            <div className="text-xs text-charcoal/60">
              {prefs.updatedAt
                ? `Last updated ${new Date(prefs.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                : "Default privacy posture: promotional emails disabled"}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(promotionalEmails ||
                newCollectionAlerts ||
                stockAndWishlistAlerts) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingPrefs}
                  onClick={() => void handleUnsubscribeAllMarketing()}
                >
                  Unsubscribe All Marketing
                </Button>
              )}
              <Button type="submit" size="sm" disabled={savingPrefs}>
                {savingPrefs ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  "Save Preferences"
                )}
              </Button>
            </div>
          </div>
        </form>
      </section>

      {/* In-App Notifications Feed */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-blush/40 pb-5">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-aubergine sm:text-3xl">
              Activity &amp; Order Alerts
            </h2>
            <p className="mt-1 text-sm text-charcoal/75">
              {unreadCount > 0
                ? `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.`
                : "All notifications are caught up."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(false);
                void loadFeed({ page: 1, unreadOnly: false });
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                !unreadOnly
                  ? "border-aubergine bg-aubergine text-ivory"
                  : "border-blush/75 bg-white text-charcoal hover:border-plum",
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(true);
                void loadFeed({ page: 1, unreadOnly: true });
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                unreadOnly
                  ? "border-aubergine bg-aubergine text-ivory"
                  : "border-blush/75 bg-white text-charcoal hover:border-plum",
              )}
            >
              Unread ({unreadCount})
            </button>

            {unreadCount > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
              >
                {markingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                <span>Mark all read</span>
              </Button>
            ) : null}
          </div>
        </div>

        {feedError ? (
          <div className="mt-4 rounded-2xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
            {feedError}
          </div>
        ) : null}

        <div className="mt-5">
          {feedLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-charcoal/70">
              <Loader2 className="h-4 w-4 animate-spin text-plum" />
              <span>Refreshing notifications...</span>
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title={
                unreadOnly
                  ? "No unread notifications"
                  : "No notifications yet"
              }
              description={
                unreadOnly
                  ? "Switch to All to review past order and account updates."
                  : "Order confirmations, status updates, dispatches, and delivery notices will appear here."
              }
            />
          ) : (
            <ul className="space-y-3">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center",
                    item.isRead
                      ? "border-blush/50 bg-white"
                      : "border-plum/45 bg-peach/35",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!item.isRead ? (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-plum"
                          aria-label="Unread"
                        />
                      ) : null}
                      <p className="font-serif text-lg font-semibold text-aubergine">
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal/80">
                      {item.message}
                    </p>
                    <p className="mt-1.5 text-[11px] text-charcoal/55">
                      {new Date(item.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!item.isRead ? (
                      <button
                        type="button"
                        disabled={markingId === item.id}
                        onClick={() => void handleMarkSingleRead(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-blush/80 bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal hover:border-plum cursor-pointer"
                      >
                        {markingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5 text-plum" />
                        )}
                        <span>Mark read</span>
                      </button>
                    ) : null}

                    <Link
                      href={item.href}
                      onClick={() => {
                        if (!item.isRead) void handleMarkSingleRead(item);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-aubergine px-3.5 py-1.5 text-xs font-medium text-ivory transition-colors hover:bg-plum"
                    >
                      <span>{item.orderNumber ? "View Order" : "Open"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pagination.totalPages > 1 ? (
            <div className="mt-5 flex items-center justify-between border-t border-blush/40 pt-4 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || feedLoading}
                  onClick={() =>
                    void loadFeed({ page: pagination.page - 1, unreadOnly })
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    pagination.page >= pagination.totalPages || feedLoading
                  }
                  onClick={() =>
                    void loadFeed({ page: pagination.page + 1, unreadOnly })
                  }
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
