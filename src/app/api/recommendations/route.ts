import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import {
  getPersonalizedRecommendations,
  getStorefrontProductsBySlugs,
} from "@/lib/services/recommendations";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const currentSlug = request.nextUrl.searchParams.get("currentSlug");
    const recentParam = request.nextUrl.searchParams.get("recentSlugs") ?? "";
    const recentSlugs = recentParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "4");
    const limit = Number.isFinite(limitParam) ? Math.min(8, Math.max(1, limitParam)) : 4;

    const [recentlyViewed, recommended] = await Promise.all([
      getStorefrontProductsBySlugs(
        recentSlugs.filter((s) => s !== currentSlug),
      ),
      getPersonalizedRecommendations({
        userIdHex: user?.id ?? null,
        currentSlug,
        recentSlugs,
        limit,
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          recentlyViewed: recentlyViewed.slice(0, limit),
          recommended,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
