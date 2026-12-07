import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getAdminSalesAnalytics } from "@/lib/services/analytics";
import { ServiceError } from "@/lib/services/errors";
import { adminAnalyticsQuerySchema } from "@/lib/validators/phase11";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["admin"]);
    const rawPeriod = request.nextUrl.searchParams.get("period") ?? "daily";
    const parsed = adminAnalyticsQuerySchema.safeParse({ period: rawPeriod });
    if (!parsed.success) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid analytics period filter.",
        400,
      );
    }

    const report = await getAdminSalesAnalytics(parsed.data.period);

    return NextResponse.json(
      { success: true, data: report },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
