import { NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();

    return NextResponse.json(
      {
        success: true,
        data: { user },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
