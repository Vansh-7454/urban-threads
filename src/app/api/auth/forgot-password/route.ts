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
import { requestPasswordReset } from "@/lib/services/auth";

const FORGOT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const FORGOT_MAX_ATTEMPTS = 5;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    enforceRateLimit(
      `forgot-password:${ip}`,
      FORGOT_MAX_ATTEMPTS,
      FORGOT_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    const result = await requestPasswordReset(body);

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
