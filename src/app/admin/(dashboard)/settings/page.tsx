import type { Metadata } from "next";
import { AdminSettingsClient } from "@/components/admin/admin-settings-client";
import { requireAdminAuth } from "@/lib/auth";
import { getStoreSettings } from "@/lib/services/admin-settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Store Settings",
  description: "Configure URBAN THREADS store identity, shipping, and thresholds.",
};

export default async function AdminSettingsPage() {
  const adminUser = await requireAdminAuth("/admin/settings");
  const initialSettings = await getStoreSettings(adminUser.storeId ?? null);

  return <AdminSettingsClient initialSettings={initialSettings} />;
}
