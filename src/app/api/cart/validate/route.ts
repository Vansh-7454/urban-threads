import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { validateGuestCartItems } from "@/lib/services/cart";

export const dynamic = "force-dynamic";

const VALIDATE_WINDOW_MS = 5 * 60 * 1000;
const VALIDATE_MAX = 90;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    enforceRateLimit(`guest-cart-validate:${ip}`, VALIDATE_MAX, VALIDATE_WINDOW_MS);

    const body = await parseJsonBody(request);
    const cart = await validateGuestCartItems(body);

    return NextResponse.json(
      {
        success: true,
        data: { cart },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
