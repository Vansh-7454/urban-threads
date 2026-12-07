import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { listPublicFaqs } from "@/lib/services/support";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const faqs = await listPublicFaqs();
    return NextResponse.json(
      { success: true, data: { faqs } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
