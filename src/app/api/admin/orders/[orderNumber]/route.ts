import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getAdminOrderByNumber } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireApiRole(["admin"]);
    const { orderNumber } = await context.params;
    const order = await getAdminOrderByNumber(orderNumber, admin);

    return NextResponse.json(
      {
        success: true,
        data: { order },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
