import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { assertSameOrigin, enforceRateLimit, getClientIp } from "@/lib/security";
import { superAdminUpdateStore } from "@/lib/services/stores";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const superAdmin = await requireApiRole(["super_admin"]);
    enforceRateLimit(
      `platform-store-update:${superAdmin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const updated = await superAdminUpdateStore(superAdmin, id, body);

    return NextResponse.json(
      { success: true, data: updated },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/stores/[id]" });
  }
}
