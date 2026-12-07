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
import { ServiceError } from "@/lib/services/errors";
import { evaluateLoyaltyRedemption } from "@/lib/services/loyalty";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import { loyaltyPreviewSchema } from "@/lib/validators/phase11";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `loyalty-preview:${user.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const body = sanitizeNoSqlPayload(await parseJsonBody(request));
    const parsed = loyaltyPreviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid loyalty points amount.",
        400,
        formatZodErrors(parsed.error),
      );
    }

    const cart = await getCustomerCart(user.id);
    const preview = await evaluateLoyaltyRedemption({
      userIdHex: user.id,
      eligibleSubtotalInr: cart.summary.subtotal,
      requestedPoints: parsed.data.pointsToRedeem,
    });

    return NextResponse.json(
      { success: true, data: preview },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
