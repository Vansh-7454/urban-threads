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
  createOrderShipmentViaProvider,
  getShippingProviderSummary,
} from "@/lib/services/shipping";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function GET() {
  try {
    await requireApiRole(["admin"]);
    const summary = getShippingProviderSummary();
    return NextResponse.json(
      { success: true, data: summary },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-shiprocket-create:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const { orderNumber } = await context.params;
    const body = await parseJsonBody(request).catch(() => ({}));
    const order = await createOrderShipmentViaProvider(admin, orderNumber, body);

    return NextResponse.json(
      { success: true, data: { order } },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
