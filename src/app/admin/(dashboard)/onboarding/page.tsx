import type { Metadata } from "next";
import { AdminOnboardingClient } from "@/components/admin/admin-onboarding-client";
import { requireAdminAuth } from "@/lib/auth";
import {
  evaluateStoreLaunchReadiness,
  getStoreUsageReport,
  resolveAdminStoreScope,
} from "@/lib/services/stores";
import { serializeStore } from "@/types/saas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Launch Readiness",
  description: "Track store setup checklist and SaaS plan usage.",
};

export default async function AdminOnboardingPage() {
  const adminUser = await requireAdminAuth("/admin/onboarding");
  const store = await resolveAdminStoreScope(adminUser);
  const [readiness, usage] = await Promise.all([
    evaluateStoreLaunchReadiness(store),
    getStoreUsageReport(store),
  ]);

  return (
    <AdminOnboardingClient
      initialStore={serializeStore(store)}
      initialReadiness={readiness}
      usage={usage}
    />
  );
}
