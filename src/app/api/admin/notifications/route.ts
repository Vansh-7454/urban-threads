import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAdminEmailLogs } from "@/lib/email/provider";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import {
  listAdminNotifications,
  markAdminNotificationsRead,
} from "@/lib/services/admin-notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["admin"]);
    const includeEmailLogs =
      request.nextUrl.searchParams.get("includeEmailLogs") === "true";

    const [notifData, emailData] = await Promise.all([
      listAdminNotifications(includeEmailLogs ? 50 : 25),
      includeEmailLogs ? listAdminEmailLogs(40) : Promise.resolve(null),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          ...notifData,
          ...(emailData ? { emailDelivery: emailData } : {}),
        },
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
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-notifications:${admin.id}:${getClientIp(request)}`,
      80,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const result = await markAdminNotificationsRead(body);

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
