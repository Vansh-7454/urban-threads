import type { Metadata } from "next";
import { AdminReturnsClient } from "@/components/admin/admin-returns-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminReturns } from "@/lib/services/returns";
import type { SerializedReturnRequest } from "@/types/phase11";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Returns & Refunds",
  description: "Review customer return and replacement requests and record manual COD refunds.",
};

export default async function AdminReturnsPage() {
  await requireAdminAuth("/admin/returns");

  let returns: SerializedReturnRequest[] = [];
  if (isMongoConfigured()) {
    try {
      const res = await listAdminReturns({ page: 1, limit: 30 });
      returns = res.returns;
    } catch (error) {
      console.error("[Admin Returns] Initial load error:", error);
    }
  }

  return <AdminReturnsClient initialReturns={returns} />;
}
