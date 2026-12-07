import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAdminReturns } from "@/lib/services/returns";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["admin"]);
    const status = request.nextUrl.searchParams.get("status") ?? "ALL";
    const page = Number(request.nextUrl.searchParams.get("page") ?? "1") || 1;
    const limit =
      Number(request.nextUrl.searchParams.get("limit") ?? "20") || 20;

    const result = await listAdminReturns({ status, page, limit });
    return NextResponse.json(
      { success: true, data: result },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
