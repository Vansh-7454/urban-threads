import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listOnboardingInvites } from "@/lib/services/onboarding";
import { listPlatformStoresOverview } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["super_admin"]);
    const params = request.nextUrl.searchParams;
    const [overview, invites] = await Promise.all([
      listPlatformStoresOverview({
        status: params.get("status") ?? undefined,
        search: params.get("search") ?? undefined,
      }),
      listOnboardingInvites(40),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: { ...overview, invites },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/overview" });
  }
}
