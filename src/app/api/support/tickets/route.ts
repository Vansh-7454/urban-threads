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
import {
  createSupportTicket,
  listCustomerSupportTickets,
} from "@/lib/services/support";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiAuth();
    const tickets = await listCustomerSupportTickets(user.id);
    return NextResponse.json(
      { success: true, data: { tickets } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `support-ticket:${user.id}:${getClientIp(request)}`,
      12,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const ticket = await createSupportTicket(user, body);
    return NextResponse.json(
      { success: true, data: { ticket } },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
