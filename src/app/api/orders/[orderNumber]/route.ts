import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { getCustomerOrderByNumber } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiAuth();
    const { orderNumber } = await context.params;
    const order = await getCustomerOrderByNumber(user.id, orderNumber);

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
