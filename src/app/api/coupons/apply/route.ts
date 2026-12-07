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
import { getCustomerCart } from "@/lib/services/cart";
import { evaluateCouponForUser } from "@/lib/services/coupons";
import { ServiceError } from "@/lib/services/errors";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `coupon-apply:${user.id}:${getClientIp(request)}`,
      20,
      10 * 60 * 1000,
    );

    const body = (await parseJsonBody(request)) as { code?: unknown };
    const cart = await getCustomerCart(user.id);

    if (cart.items.length === 0) {
      throw new ServiceError(
        "BAD_REQUEST",
        "Your shopping bag is empty.",
        400,
      );
    }

    const coupon = await evaluateCouponForUser({
      authenticatedUserId: user.id,
      rawCode: body?.code,
      cartSubtotal: cart.summary.subtotal,
    });

    return NextResponse.json(
      {
        success: true,
        data: { coupon },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
