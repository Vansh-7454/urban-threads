import type { Metadata } from "next";
import { PlatformPlansClient } from "@/components/platform/platform-plans-client";
import { listSaasPlans } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform SaaS · Plans & Limits",
  description: "Configure SaaS tiers and feature limits.",
};

export default async function PlatformPlansPage() {
  const plans = await listSaasPlans();
  return <PlatformPlansClient initialPlans={plans} />;
}
