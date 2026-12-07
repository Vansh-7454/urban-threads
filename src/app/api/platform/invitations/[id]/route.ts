import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { assertSameOrigin, enforceRateLimit, getClientIp } from "@/lib/security";
import { revokeOnboardingInvite } from "@/lib/services/onboarding";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const superAdmin = await requireApiRole(["super_admin"]);
    enforceRateLimit(
      `platform-invite-revoke:${superAdmin.id}:${getClientIp(request)}`,
      30,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const invite = await revokeOnboardingInvite(superAdmin, id);

    return NextResponse.json(
      { success: true, data: { invite } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/invitations/[id]" });
  }
}
