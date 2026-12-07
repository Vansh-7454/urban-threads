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
  adjustAdminInventoryStock,
  listAdminInventory,
} from "@/lib/services/admin-inventory";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireApiRole(["admin"]);
    const params = request.nextUrl.searchParams;
    const result = await listAdminInventory(
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        stockFilter: params.get("stockFilter") ?? undefined,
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

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-inventory:${admin.id}:${getClientIp(request)}`,
      100,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const result = await adjustAdminInventoryStock(admin, body);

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
