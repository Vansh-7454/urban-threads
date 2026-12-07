import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { syncOrderCourierTracking } from "@/lib/services/shipping";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-shiprocket-sync:${admin.id}:${getClientIp(request)}`,
      60,
      10 * 60 * 1000,
    );

    const { orderNumber } = await context.params;
    const order = await syncOrderCourierTracking(admin, orderNumber);

    return NextResponse.json(
      { success: true, data: { order } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
