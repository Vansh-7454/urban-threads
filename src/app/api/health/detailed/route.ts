import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getDetailedPlatformHealthReport } from "@/lib/services/reliability";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(["super_admin"]);
    const report = await getDetailedPlatformHealthReport({ limit: 30 });
    return NextResponse.json(
      { success: true, data: report },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/health/detailed" });
  }
}
