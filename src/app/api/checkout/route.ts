import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { getCheckoutSessionData } from "@/lib/services/checkout";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiAuth();
    const storeParam = request.nextUrl.searchParams.get("store");
    const checkout = await getCheckoutSessionData(user.id, storeParam);

    return NextResponse.json(
      {
        success: true,
        data: checkout,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
