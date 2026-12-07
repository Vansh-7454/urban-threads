import { type NextRequest, NextResponse } from "next/server";
import { getActiveCategories } from "@/lib/services/categories";
import { handleApiError } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  try {
    const store = request.nextUrl.searchParams.get("store");
    const categories = await getActiveCategories(store);

    return NextResponse.json(
      {
        success: true,
        categories,
        total: categories.length,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
