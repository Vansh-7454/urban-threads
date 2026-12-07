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
import { updateCustomerProfile } from "@/lib/services/auth";

const PROFILE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const PROFILE_MAX_UPDATES = 20;

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const currentUser = await requireApiAuth();
    const ip = getClientIp(request);
    enforceRateLimit(
      `profile-update:${currentUser.id}:${ip}`,
      PROFILE_MAX_UPDATES,
      PROFILE_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    const user = await updateCustomerProfile(currentUser.id, body);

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
