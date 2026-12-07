import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getAdminAbandonedCarts } from "@/lib/services/abandoned-carts";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["admin"]);
    const rawHours = request.nextUrl.searchParams.get("thresholdHours");
    const parsedHours =
      rawHours !== null && /^\d+$/.test(rawHours)
        ? Math.min(720, Math.max(1, Number(rawHours)))
        : undefined;

    const overview = await getAdminAbandonedCarts(parsedHours);
    return NextResponse.json(
      { success: true, data: overview },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
