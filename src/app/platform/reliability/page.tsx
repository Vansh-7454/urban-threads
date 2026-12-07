import type { Metadata } from "next";
import { PlatformReliabilityClient } from "@/components/platform/platform-reliability-client";
import { getDetailedPlatformHealthReport } from "@/lib/services/reliability";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform SaaS · Reliability & Health",
  description: "Monitor database latency, errors, and safe operation retries.",
};

export default async function PlatformReliabilityPage() {
  const report = await getDetailedPlatformHealthReport({ limit: 30 });
  return <PlatformReliabilityClient initialReport={report} />;
}
