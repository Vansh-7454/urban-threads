import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { listCustomerNotifications } from "@/lib/notifications/customer-notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    const params = request.nextUrl.searchParams;

    const result = await listCustomerNotifications(user.id, {
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
      unreadOnly: params.get("unreadOnly") ?? undefined,
    });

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
