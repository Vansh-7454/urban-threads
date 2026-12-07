import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAuditLogs } from "@/lib/services/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const superAdmin = await requireApiRole(["super_admin"]);
    const params = request.nextUrl.searchParams;

    const result = await listAuditLogs(
      { role: superAdmin.role, storeId: null },
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        action: params.get("action") ?? undefined,
        storeId: params.get("storeId") ?? undefined,
        actorRole: params.get("actorRole") ?? undefined,
      },
    );

    return NextResponse.json(
      { success: true, data: result },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/audit-logs" });
  }
}
