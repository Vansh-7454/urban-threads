import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { listCustomerReturns } from "@/lib/services/returns";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiAuth();
    const returns = await listCustomerReturns(user.id);
    return NextResponse.json(
      { success: true, data: { returns } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
