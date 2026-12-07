import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAuditLogs } from "@/lib/services/audit";
import { resolveAdminStoreScope } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireApiRole(["admin"]);
    const store = await resolveAdminStoreScope(admin);
    const params = request.nextUrl.searchParams;

    const result = await listAuditLogs(
      { role: admin.role, storeId: store._id },
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        action: params.get("action") ?? undefined,
        actorRole: params.get("actorRole") ?? undefined,
      },
    );

    return NextResponse.json(
      { success: true, data: result },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/admin/audit-logs" });
  }
}
