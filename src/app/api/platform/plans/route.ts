import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import { listSaasPlans, updateSaasPlan } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(["super_admin"]);
    const plans = await listSaasPlans();
    return NextResponse.json(
      { success: true, data: { plans } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/plans" });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const superAdmin = await requireApiRole(["super_admin"]);
    const raw = (await parseJsonBody(request)) as Record<string, unknown>;
    const code = typeof raw?.code === "string" ? raw.code : "";
    if (!code) {
      throw new ServiceError("BAD_REQUEST", "Plan code is required.", 400);
    }

    const { code: _ignored, ...rest } = raw;
    void _ignored;
    const plan = await updateSaasPlan(superAdmin, code, rest);
    return NextResponse.json(
      { success: true, data: { plan } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/plans" });
  }
}
