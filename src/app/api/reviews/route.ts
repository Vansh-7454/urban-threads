import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import {
  listPublicApprovedReviews,
  submitCustomerReview,
} from "@/lib/services/reviews";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const productId =
      request.nextUrl.searchParams.get("productId") ??
      request.nextUrl.searchParams.get("slug") ??
      "";
    const reviews = await listPublicApprovedReviews(productId);

    return NextResponse.json(
      {
        success: true,
        data: { reviews },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();
    enforceRateLimit(
      `submit-review:${user.id}:${getClientIp(request)}`,
      10,
      15 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const result = await submitCustomerReview(user, body);

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
