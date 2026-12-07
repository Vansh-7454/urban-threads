import type { Metadata } from "next";
import { PlatformOverviewClient } from "@/components/platform/platform-overview-client";
import { listOnboardingInvites } from "@/lib/services/onboarding";
import { listPlatformStoresOverview } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform SaaS · Stores & Onboarding",
  description: "Super-admin store management, invitations, and launch approvals.",
};

export default async function PlatformOverviewPage() {
  const [overview, invites] = await Promise.all([
    listPlatformStoresOverview(),
    listOnboardingInvites(30),
  ]);

  return (
    <PlatformOverviewClient
      initialSummary={overview.summary}
      initialStores={overview.stores}
      initialInvites={invites}
      plans={overview.plans}
    />
  );
}
