import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  evaluateStoreLaunchReadiness,
  getStoreUsageReport,
  resolveAdminStoreScope,
} from "@/lib/services/stores";
import { serializeStore } from "@/types/saas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireApiRole(["admin"]);
    const store = await resolveAdminStoreScope(admin);
    const [readiness, usage] = await Promise.all([
      evaluateStoreLaunchReadiness(store),
      getStoreUsageReport(store),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          store: serializeStore(store),
          readiness,
          usage,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/admin/store-readiness" });
  }
}
