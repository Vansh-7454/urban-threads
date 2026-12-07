import type { Metadata } from "next";
import { AccountNotificationsClient } from "@/components/account/account-notifications-client";
import { AccountShell } from "@/components/account/account-shell";
import { requireAuth } from "@/lib/auth";
import { listCustomerNotifications } from "@/lib/notifications/customer-notifications";
import { getCustomerNotificationPreferences } from "@/lib/notifications/preferences";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications & Preferences",
  description:
    "View order updates and manage your URBAN THREADS email communication preferences.",
};

export default async function AccountNotificationsPage() {
  const user = await requireAuth("/account/notifications");

  const [initialFeed, initialPreferences] = await Promise.all([
    listCustomerNotifications(user.id, { page: 1, limit: 15 }),
    getCustomerNotificationPreferences(user.id),
  ]);

  return (
    <AccountShell
      user={user}
      title="Notifications & Alerts"
      subtitle="Stay updated on your orders and control optional promotional communications."
    >
      <AccountNotificationsClient
        initialFeed={initialFeed}
        initialPreferences={initialPreferences}
      />
    </AccountShell>
  );
}
