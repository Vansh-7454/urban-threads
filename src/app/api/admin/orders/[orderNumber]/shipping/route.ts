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
import { adminUpdateOrderShipping } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

const ADMIN_SHIPPING_WINDOW_MS = 10 * 60 * 1000;
const ADMIN_SHIPPING_MAX = 120;

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const adminUser = await requireApiRole(["admin"]);

    const ip = getClientIp(request);
    enforceRateLimit(
      `admin-order-shipping:${adminUser.id}:${ip}`,
      ADMIN_SHIPPING_MAX,
      ADMIN_SHIPPING_WINDOW_MS,
    );

    const { orderNumber } = await context.params;
    const body = await parseJsonBody(request);
    const order = await adminUpdateOrderShipping(adminUser, orderNumber, body);

    return NextResponse.json(
      {
        success: true,
        data: { order },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
