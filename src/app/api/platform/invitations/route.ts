import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { assertSameOrigin, enforceRateLimit, getClientIp } from "@/lib/security";
import {
  createOnboardingInvite,
  listOnboardingInvites,
} from "@/lib/services/onboarding";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(["super_admin"]);
    const invites = await listOnboardingInvites(50);
    return NextResponse.json(
      { success: true, data: { invites } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/invitations" });
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const superAdmin = await requireApiRole(["super_admin"]);
    enforceRateLimit(
      `platform-invite:${superAdmin.id}:${getClientIp(request)}`,
      30,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const result = await createOnboardingInvite(superAdmin, body);

    return NextResponse.json(
      { success: true, data: result },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/invitations" });
  }
}
