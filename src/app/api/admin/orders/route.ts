import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { listAdminOrders } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireApiRole(["admin"]);

    const params = request.nextUrl.searchParams;
    const result = await listAdminOrders(
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        orderStatus: params.get("orderStatus") ?? undefined,
        paymentStatus: params.get("paymentStatus") ?? undefined,
        shippingFilter: params.get("shippingFilter") ?? undefined,
        dateFrom: params.get("dateFrom") ?? undefined,
        dateTo: params.get("dateTo") ?? undefined,
        sort: params.get("sort") ?? undefined,
      },
      admin,
    );

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
