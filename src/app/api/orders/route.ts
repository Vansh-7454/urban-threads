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
import { listCustomerOrders, placeCustomerOrder } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

const PLACE_ORDER_WINDOW_MS = 10 * 60 * 1000;
const PLACE_ORDER_MAX = 20;

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    const params = request.nextUrl.searchParams;
    const result = await listCustomerOrders(user.id, {
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });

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

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `place-order:${user.id}:${ip}`,
      PLACE_ORDER_MAX,
      PLACE_ORDER_WINDOW_MS,
    );

    const storeParam = request.nextUrl.searchParams.get("store");
    const body = await parseJsonBody(request);
    const { order, idempotentReplay } = await placeCustomerOrder(
      user,
      body,
      storeParam,
    );

    return NextResponse.json(
      {
        success: true,
        data: { order, idempotentReplay },
      },
      { status: idempotentReplay ? 200 : 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
