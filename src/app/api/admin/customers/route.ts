import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAdminCustomers } from "@/lib/services/admin-customers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireApiRole(["admin"]);
    const params = request.nextUrl.searchParams;
    const result = await listAdminCustomers(
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        status: params.get("status") ?? undefined,
      },
      admin,
    );

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
