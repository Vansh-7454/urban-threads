"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2, Volume2, VolumeX } from "lucide-react";
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
} from "@/lib/notification-sound";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedCustomerNotification } from "@/types/notification";

interface NotificationsPayload {
  notifications: SerializedCustomerNotification[];
  unreadCount: number;
}

export function CustomerNotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    SerializedCustomerNotification[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyAll, setBusyAll] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const lastUnreadRef = useRef(0);
  const lastTopIdRef = useRef<string | null>(null);

  useEffect(() => {
    setSoundEnabled(isNotificationSoundEnabled());
  }, []);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=8", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await res.json()) as ApiResponse<NotificationsPayload>;
      if (res.ok && payload.success) {
        const nextList = payload.data.notifications;
        const nextUnread = payload.data.unreadCount;
        const nextTopId = nextList[0]?.id ?? null;

        if (
          initializedRef.current &&
          nextUnread > 0 &&
          (nextUnread > lastUnreadRef.current ||
            (nextTopId !== null && nextTopId !== lastTopIdRef.current))
        ) {
          playNotificationSound("customer");
        }

        initializedRef.current = true;
        lastUnreadRef.current = nextUnread;
        lastTopIdRef.current = nextTopId;

        setNotifications(nextList);
        setUnreadCount(nextUnread);
      }
    } catch {
      // Ignore background fetch failures cleanly
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications(true);
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  async function handleMarkSingleRead(notificationId: string) {
    try {
      const res = await fetch(`/api/notifications/${notificationId}/read`, {
        method: "PATCH",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as ApiResponse<{
        notification: SerializedCustomerNotification;
        unreadCount: number;
      }>;
      if (res.ok && payload.success) {
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId ? { ...item, isRead: true } : item,
          ),
        );
        setUnreadCount(payload.data.unreadCount);
      }
    } catch {
      // Ignore transient errors
    }
  }

  async function handleMarkAllRead() {
    setBusyAll(true);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as ApiResponse<{
        unreadCount: number;
      }>;
      if (res.ok && payload.success) {
        setNotifications((prev) =>
          prev.map((item) => ({ ...item, isRead: true })),
        );
        setUnreadCount(payload.data.unreadCount);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setBusyAll(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchNotifications();
        }}
        aria-label="Your notifications"
        aria-expanded={open}
        className="relative rounded-full p-2 text-charcoal transition-colors hover:bg-sand/70 cursor-pointer"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 ? (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-plum px-1 text-[10px] font-medium text-ivory">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Customer notifications"
          className="absolute right-0 mt-2.5 w-80 overflow-hidden rounded-2xl border border-blush/55 bg-ivory shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-blush/45 bg-peach/45 px-4 py-3">
            <div>
              <p className="font-serif text-base font-semibold text-aubergine">
                Order &amp; Account Updates
              </p>
              <p className="text-[11px] text-charcoal/70">
                {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  setNotificationSoundEnabled(next);
                  if (next) playNotificationSound("customer", true);
                }}
                title={soundEnabled ? "Mute notification sound" : "Enable notification sound"}
                aria-label={soundEnabled ? "Mute notification sound" : "Enable notification sound"}
                className="rounded-full border border-blush/70 bg-white p-1.5 text-charcoal/75 transition-colors hover:border-plum hover:text-plum cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-plum" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-charcoal/45" />
                )}
              </button>

              {unreadCount > 0 ? (
                <button
                  type="button"
                  disabled={busyAll}
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-plum hover:text-aubergine disabled:opacity-60 cursor-pointer"
                >
                  {busyAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Mark all read</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="max-h-80 divide-y divide-blush/35 overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-charcoal/65">
                <Loader2 className="h-4 w-4 animate-spin text-plum" />
                <span>Loading updates...</span>
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-charcoal/65">
                No notifications yet. Order confirmations, dispatches, and
                delivery alerts appear here automatically.
              </p>
            ) : (
              notifications.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setOpen(false);
                    if (!item.isRead) {
                      void handleMarkSingleRead(item.id);
                    }
                  }}
                  className={cn(
                    "block px-4 py-3 text-xs transition-colors hover:bg-peach/40",
                    !item.isRead && "bg-peach/25",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-aubergine">{item.title}</p>
                    {!item.isRead ? (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-plum" />
                    ) : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-charcoal/75">
                    {item.message}
                  </p>
                  <p className="mt-1 text-[10px] text-charcoal/50">
                    {new Date(item.createdAt).toLocaleString("en-IN", {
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

          <div className="border-t border-blush/45 bg-peach/30 px-4 py-2.5 text-center">
            <Link
              href="/account/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-plum hover:text-aubergine"
            >
              View All Notifications &amp; Preferences →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
