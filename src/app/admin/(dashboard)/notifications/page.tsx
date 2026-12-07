import type { Metadata } from "next";
import { AdminNotificationsClient } from "@/components/admin/admin-notifications-client";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminEmailLogs } from "@/lib/email/provider";
import { listAdminNotifications } from "@/lib/services/admin-notifications";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Notifications & Email Delivery",
  description:
    "Monitor store alerts and outbound email delivery status logs.",
};

export default async function AdminNotificationsPage() {
  await requireAdminAuth("/admin/notifications");

  const [notifData, emailDelivery] = await Promise.all([
    listAdminNotifications(50),
    listAdminEmailLogs(40),
  ]);

  return (
    <AdminNotificationsClient
      initialNotifications={notifData.notifications}
      initialUnreadCount={notifData.unreadCount}
      initialEmailDelivery={emailDelivery}
    />
  );
}
