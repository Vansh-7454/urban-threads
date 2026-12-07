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
import { mergeGuestWishlistWithCustomerWishlist } from "@/lib/services/wishlist";

export const dynamic = "force-dynamic";

const MERGE_WINDOW_MS = 10 * 60 * 1000;
const MERGE_MAX = 20;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `wishlist-merge:${user.id}:${ip}`,
      MERGE_MAX,
      MERGE_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    const wishlist = await mergeGuestWishlistWithCustomerWishlist(
      user.id,
      body,
    );

    return NextResponse.json(
      {
        success: true,
        data: { wishlist },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
