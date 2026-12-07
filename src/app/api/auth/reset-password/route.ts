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
import { resetCustomerPassword } from "@/lib/services/auth";

const RESET_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RESET_MAX_ATTEMPTS = 6;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    enforceRateLimit(
      `reset-password:${ip}`,
      RESET_MAX_ATTEMPTS,
      RESET_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    await resetCustomerPassword(body);

    return NextResponse.json(
      {
        success: true,
        data: {
          message:
            "Your password has been updated. Please sign in with your new password.",
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
