import { NextResponse, type NextRequest } from "next/server";
import { queryActiveProducts } from "@/lib/services/products";
import { handleApiError } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const result = await queryActiveProducts({
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
      search: params.get("search") ?? undefined,
      category: params.get("category") ?? undefined,
      gender: params.get("gender") ?? undefined,
      minPrice: params.get("minPrice") ?? undefined,
      maxPrice: params.get("maxPrice") ?? undefined,
      size: params.get("size") ?? undefined,
      color: params.get("color") ?? undefined,
      featured: params.get("featured") ?? undefined,
      newArrival: params.get("newArrival") ?? undefined,
      sort: params.get("sort") ?? undefined,
      ids: params.get("ids") ?? undefined,
      store: params.get("store") ?? undefined,
    });

    return NextResponse.json(
      {
        success: true,
        products: result.products,
        pagination: result.pagination,
        total: result.total,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
