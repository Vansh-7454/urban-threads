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
import { deleteAdminFaq, updateAdminFaq } from "@/lib/services/support";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-faqs:${admin.id}:${getClientIp(request)}`,
      60,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const faq = await updateAdminFaq(id, body);
    return NextResponse.json(
      { success: true, data: { faq } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-faqs:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    await deleteAdminFaq(id);
    return NextResponse.json(
      { success: true, data: { deleted: true } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
