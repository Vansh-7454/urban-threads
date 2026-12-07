import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { cancelCustomerOrder } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

const CANCEL_WINDOW_MS = 10 * 60 * 1000;
const CANCEL_MAX = 15;

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `cancel-order:${user.id}:${ip}`,
      CANCEL_MAX,
      CANCEL_WINDOW_MS,
    );

    const { orderNumber } = await context.params;
    const body = await parseJsonBody(request);
    const order = await cancelCustomerOrder(user, orderNumber, body);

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
