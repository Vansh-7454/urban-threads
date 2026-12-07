import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import {
  deleteAdminReview,
  listAdminReviews,
  moderateAdminReview,
} from "@/lib/services/reviews";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireApiRole(["admin"]);
    const params = request.nextUrl.searchParams;
    const result = await listAdminReviews({
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
      status: params.get("status") ?? undefined,
      search: params.get("search") ?? undefined,
    });

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-reviews:${admin.id}:${getClientIp(request)}`,
      80,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const review = await moderateAdminReview(admin, body);

    return NextResponse.json(
      {
        success: true,
        data: { review },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-reviews:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const reviewId = request.nextUrl.searchParams.get("id") ?? "";
    const result = await deleteAdminReview(reviewId);

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
