import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getDetailedPlatformHealthReport } from "@/lib/services/reliability";
import { platformErrorQuerySchema } from "@/lib/validators/saas";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["super_admin"]);
    const params = request.nextUrl.searchParams;
    const parsed = platformErrorQuerySchema.safeParse({
      status: params.get("status") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });

    const report = await getDetailedPlatformHealthReport(
      parsed.success ? parsed.data : { limit: 30 },
    );
    return NextResponse.json(
      { success: true, data: report },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/platform/reliability" });
  }
}
