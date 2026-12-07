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
import { loginCustomer } from "@/lib/services/auth";

const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_MAX_IP_ATTEMPTS = 10;
const LOGIN_MAX_EMAIL_ATTEMPTS = 8;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    enforceRateLimit(`login:ip:${ip}`, LOGIN_MAX_IP_ATTEMPTS, LOGIN_WINDOW_MS);

    const body = await parseJsonBody(request);

    if (
      body !== null &&
      typeof body === "object" &&
      "email" in body &&
      typeof (body as { email?: unknown }).email === "string"
    ) {
      const normalizedEmail = (body as { email: string }).email
        .trim()
        .toLowerCase();
      if (normalizedEmail) {
        enforceRateLimit(
          `login:acct:${ip}:${normalizedEmail}`,
          LOGIN_MAX_EMAIL_ATTEMPTS,
          LOGIN_WINDOW_MS,
        );
      }
    }

    const user = await loginCustomer(body);

    return NextResponse.json(
      {
        success: true,
        data: { user },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
