import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import {
  getCustomerNotificationPreferences,
  updateCustomerNotificationPreferences,
} from "@/lib/notifications/preferences";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiAuth();
    const preferences = await getCustomerNotificationPreferences(user.id);

    return NextResponse.json(
      {
        success: true,
        data: { preferences },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `notif-prefs:${user.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const preferences = await updateCustomerNotificationPreferences(
      user.id,
      body,
    );

    return NextResponse.json(
      {
        success: true,
        data: { preferences },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
