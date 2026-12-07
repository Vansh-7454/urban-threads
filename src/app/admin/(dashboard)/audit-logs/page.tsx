import type { Metadata } from "next";
import { AuditLogsClient } from "@/components/saas/audit-logs-client";
import { requireAdminAuth } from "@/lib/auth";
import { listAuditLogs } from "@/lib/services/audit";
import { resolveAdminStoreScope } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Audit Logs",
  description: "Searchable store activity and change history.",
};

export default async function AdminAuditLogsPage() {
  const adminUser = await requireAdminAuth("/admin/audit-logs");
  const store = await resolveAdminStoreScope(adminUser);
  const initial = await listAuditLogs(
    { role: "admin", storeId: store._id },
    { page: 1, limit: 25 },
  );

  return (
    <AuditLogsClient
      mode="store"
      initialLogs={initial.logs}
      initialPagination={initial.pagination}
    />
  );
}
