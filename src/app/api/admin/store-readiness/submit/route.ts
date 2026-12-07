import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { assertSameOrigin, enforceRateLimit, getClientIp } from "@/lib/security";
import { submitStoreForLaunchReview } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-launch-submit:${admin.id}:${getClientIp(request)}`,
      15,
      10 * 60 * 1000,
    );

    const result = await submitStoreForLaunchReview(admin);
    return NextResponse.json(
      { success: true, data: result },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/admin/store-readiness/submit" });
  }
}
