import { NextResponse } from "next/server";
import { getActiveCategoryBySlug } from "@/lib/services/categories";
import { handleApiError } from "@/lib/api-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const result = await getActiveCategoryBySlug(slug);

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: "Category not found",
          },
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        category: result.category,
        children: result.children,
        productCount: result.productCount,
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
