import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getAdminDashboardOverview } from "@/lib/services/admin-dashboard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireApiRole(["admin"]);
    const overview = await getAdminDashboardOverview(admin);

    return NextResponse.json(
      {
        success: true,
        data: overview,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
