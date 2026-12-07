import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { markCustomerNotificationRead } from "@/lib/notifications/customer-notifications";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `notif-read:${user.id}:${getClientIp(request)}`,
      120,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const result = await markCustomerNotificationRead(user.id, id);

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
