import type { Metadata } from "next";
import { AuditLogsClient } from "@/components/saas/audit-logs-client";
import { listAuditLogs } from "@/lib/services/audit";
import { listPlatformStoresOverview } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform SaaS · Audit Logs",
  description: "Cross-store super-admin and store-owner activity trail.",
};

export default async function PlatformAuditLogsPage() {
  const [initial, overview] = await Promise.all([
    listAuditLogs({ role: "super_admin", storeId: null }, { page: 1, limit: 25 }),
    listPlatformStoresOverview(),
  ]);

  return (
    <AuditLogsClient
      mode="platform"
      initialLogs={initial.logs}
      initialPagination={initial.pagination}
      stores={overview.stores.map((s) => ({ id: s.store.id, name: s.store.name }))}
    />
  );
}
