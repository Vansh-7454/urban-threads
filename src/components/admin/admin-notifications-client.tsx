"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Mail,
  MailX,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
} from "@/lib/notification-sound";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedAdminNotification } from "@/types/admin";
import type { SerializedEmailLog } from "@/types/notification";

interface AdminNotificationsClientProps {
  initialNotifications: SerializedAdminNotification[];
  initialUnreadCount: number;
  initialEmailDelivery: {
    providerConfigured: boolean;
    logs: SerializedEmailLog[];
    summary: {
      sent: number;
      failed: number;
      skippedUnconfigured: number;
    };
  };
}

export function AdminNotificationsClient({
  initialNotifications,
  initialUnreadCount,
  initialEmailDelivery,
}: AdminNotificationsClientProps) {
  const [notifications, setNotifications] =
    useState<SerializedAdminNotification[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [emailDelivery, setEmailDelivery] = useState(initialEmailDelivery);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    setSoundEnabled(isNotificationSoundEnabled());
  }, []);

  async function refreshAll() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/notifications?includeEmailLogs=true", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<{
        notifications: SerializedAdminNotification[];
        unreadCount: number;
        emailDelivery?: typeof initialEmailDelivery;
      }>;
      if (res.ok && json.success) {
        setNotifications(json.data.notifications);
        setUnreadCount(json.data.unreadCount);
        if (json.data.emailDelivery) {
          setEmailDelivery(json.data.emailDelivery);
        }
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleMarkRead(notificationId?: string, markAll?: boolean) {
    if (markAll) setMarkingAll(true);
    else if (notificationId) setBusyId(notificationId);

    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          markAll ? { markAll: true } : { notificationId },
        ),
      });
      const json = (await res.json()) as ApiResponse<{
        notifications: SerializedAdminNotification[];
        unreadCount: number;
      }>;
      if (res.ok && json.success) {
        setNotifications(json.data.notifications);
        setUnreadCount(json.data.unreadCount);
      }
    } finally {
      setMarkingAll(false);
      setBusyId(null);
    }
  }

  const displayedNotifications = unreadOnly
    ? notifications.filter((n) => !n.isRead)
    : notifications;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-[#E8F5FC] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#1677BB] uppercase">
            Real-Time Store Alerts
          </span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-[#18181B] sm:text-4xl">
            Store <span className="font-script font-bold text-[#EF3D45]">Notifications</span>
          </h1>
          <p className="mt-1 text-sm text-[#526071]">
            Monitor new orders, customer cancellations, and low-stock warnings in real time.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => void refreshAll()}
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>Refresh</span>
        </Button>
      </header>

      {/* Clean Store Alert Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DCEEF9] border-t-4 border-t-[#2399DC] bg-white p-5 shadow-xs">
          <p className="text-[11px] font-bold tracking-wider text-[#1677BB] uppercase">
            Total Store Alerts
          </p>
          <p className="mt-1 font-serif text-3xl font-bold text-[#18181B]">
            {notifications.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#FAC1C4] border-t-4 border-t-[#EF3D45] bg-white p-5 shadow-xs">
          <p className="text-[11px] font-bold tracking-wider text-[#EF3D45] uppercase">
            Unread Alerts
          </p>
          <p className="mt-1 font-serif text-3xl font-bold text-[#18181B]">
            {unreadCount}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFE373] border-t-4 border-t-[#FFD52E] bg-white p-5 shadow-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#B45309] uppercase">
              Alert Chime Sound
            </p>
            <p className="mt-1 text-base font-bold text-[#18181B]">
              {soundEnabled ? "Sound On" : "Muted"}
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
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-bold text-[#18181B] transition-colors hover:border-[#2399DC] hover:bg-[#E8F5FC] cursor-pointer"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#1677BB]" />
                <span>Mute</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#526071]" />
                <span>Enable</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Admin In-App Alerts Feed */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-blush/45 pb-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-aubergine">
              Admin Store Alerts ({unreadCount} unread)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer",
                !unreadOnly
                  ? "border-aubergine bg-aubergine text-ivory"
                  : "border-blush/75 bg-white text-charcoal",
              )}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer",
                unreadOnly
                  ? "border-aubergine bg-aubergine text-ivory"
                  : "border-blush/75 bg-white text-charcoal",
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
                onClick={() => void handleMarkRead(undefined, true)}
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

        <div className="mt-4">
          {displayedNotifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title={unreadOnly ? "No unread admin alerts" : "No admin alerts yet"}
              description="Order confirmations, cancellations, low-stock warnings, and warehouse adjustments appear here automatically."
            />
          ) : (
            <ul className="space-y-2.5">
              {displayedNotifications.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center",
                    n.isRead
                      ? "border-blush/45 bg-white"
                      : "border-plum/45 bg-peach/30",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead ? (
                        <span className="h-2 w-2 rounded-full bg-plum" />
                      ) : null}
                      <span className="rounded-full bg-peach px-2.5 py-0.5 text-[10px] font-semibold text-aubergine uppercase">
                        {n.type.replace(/_/g, " ")}
                      </span>
                      <p className="font-semibold text-aubergine">{n.title}</p>
                    </div>
                    <p className="mt-1 text-xs text-charcoal/80">{n.message}</p>
                    <p className="mt-1 text-[11px] text-charcoal/55">
                      {new Date(n.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!n.isRead ? (
                      <button
                        type="button"
                        disabled={busyId === n.id}
                        onClick={() => void handleMarkRead(n.id, false)}
                        className="inline-flex items-center gap-1 rounded-full border border-blush/75 bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal hover:border-plum cursor-pointer"
                      >
                        {busyId === n.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5 text-plum" />
                        )}
                        <span>Mark read</span>
                      </button>
                    ) : null}
                    <Link
                      href={n.href}
                      onClick={() => {
                        if (!n.isRead) void handleMarkRead(n.id, false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-aubergine px-3.5 py-1.5 text-xs font-medium text-ivory hover:bg-plum"
                    >
                      <span>Inspect</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Outbound Email Delivery Audit Log (Only shown when Resend is configured) */}
      {emailDelivery.providerConfigured ? (
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex items-center gap-2 border-b border-blush/45 pb-4">
          <Mail className="h-4 w-4 text-plum" />
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Email Delivery Audit Log
          </h2>
        </div>

        {emailDelivery.logs.length === 0 ? (
          <p className="mt-4 text-xs text-charcoal/65">
            No email dispatch attempts recorded yet. When customers register,
            place orders, or trigger stock/reset notifications, their honest
            delivery statuses will appear here.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-blush/45 text-[10px] font-semibold tracking-wider text-charcoal/65 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">When</th>
                  <th className="px-3 py-2.5">Template</th>
                  <th className="px-3 py-2.5">Recipient</th>
                  <th className="px-3 py-2.5">Order</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="py-2.5 pl-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/30">
                {emailDelivery.logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-charcoal/65">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-aubergine">
                      {log.template}
                    </td>
                    <td className="px-3 py-2.5 text-charcoal">
                      {log.recipientEmail}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-charcoal/75">
                      {log.orderNumber ?? "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                          log.status === "SENT"
                            ? "bg-sage/30 text-charcoal"
                            : log.status === "FAILED" ||
                                log.status === "INVALID_RECIPIENT"
                              ? "bg-error/15 text-error"
                              : "bg-caramel/20 text-caramel",
                        )}
                      >
                        {log.status === "FAILED" ? (
                          <MailX className="h-3 w-3" />
                        ) : null}
                        <span>{log.status}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-charcoal/70">
                      {log.errorMessage
                        ? log.errorMessage
                        : log.providerMessageId
                          ? `ID: ${log.providerMessageId}`
                          : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      ) : null}
    </div>
  );
}
