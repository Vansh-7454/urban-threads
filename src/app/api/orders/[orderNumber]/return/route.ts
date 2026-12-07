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
import {
  listCustomerReturns,
  submitCustomerReturnRequest,
} from "@/lib/services/returns";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiAuth();
    const { orderNumber } = await context.params;
    const returns = await listCustomerReturns(user.id, orderNumber);
    return NextResponse.json(
      { success: true, data: { returns } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `order-return:${user.id}:${getClientIp(request)}`,
      15,
      10 * 60 * 1000,
    );

    const { orderNumber } = await context.params;
    const body = await parseJsonBody(request);
    const returnRequest = await submitCustomerReturnRequest(
      user,
      orderNumber,
      body,
    );

    return NextResponse.json(
      { success: true, data: { returnRequest } },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
