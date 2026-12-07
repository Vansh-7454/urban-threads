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
import { validateCheckoutSubmission } from "@/lib/services/checkout";

export const dynamic = "force-dynamic";

const CHECKOUT_VALIDATE_WINDOW_MS = 10 * 60 * 1000;
const CHECKOUT_VALIDATE_MAX = 30;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `checkout-validate:${user.id}:${ip}`,
      CHECKOUT_VALIDATE_MAX,
      CHECKOUT_VALIDATE_WINDOW_MS,
    );

    const storeParam = request.nextUrl.searchParams.get("store");
    const body = await parseJsonBody(request);
    const validation = await validateCheckoutSubmission(user.id, body, storeParam);

    return NextResponse.json(
      {
        success: true,
        data: validation,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
