import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import {
  getStoreSettings,
  updateStoreSettings,
} from "@/lib/services/admin-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireApiRole(["admin"]);
    const settings = await getStoreSettings(admin.storeId ?? null);

    return NextResponse.json(
      {
        success: true,
        data: { settings },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-settings:${admin.id}:${getClientIp(request)}`,
      30,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const settings = await updateStoreSettings(admin, body);

    return NextResponse.json(
      {
        success: true,
        data: { settings },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
