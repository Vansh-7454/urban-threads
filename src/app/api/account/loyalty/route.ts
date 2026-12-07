import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { getCustomerLoyaltySummary } from "@/lib/services/loyalty";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiAuth();
    const loyalty = await getCustomerLoyaltySummary(user.id);
    return NextResponse.json(
      { success: true, data: { loyalty } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
