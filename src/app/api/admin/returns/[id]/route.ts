import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { adminUpdateReturnRequest } from "@/lib/services/returns";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-returns:${admin.id}:${getClientIp(request)}`,
      60,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const updated = await adminUpdateReturnRequest(admin, id, body);

    return NextResponse.json(
      { success: true, data: { returnRequest: updated } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
