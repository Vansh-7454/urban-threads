import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { getCurrentUser, requireApiAuth } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import {
  addProductToCustomerWishlist,
  getCustomerWishlist,
  resolvePublicWishlistProducts,
} from "@/lib/services/wishlist";

export const dynamic = "force-dynamic";

const WISHLIST_WINDOW_MS = 5 * 60 * 1000;
const WISHLIST_MAX = 80;

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      const idsParam = request.nextUrl.searchParams.get("ids") ?? "";
      const rawIds = idsParam
        ? idsParam
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const wishlist = await resolvePublicWishlistProducts(rawIds);

      return NextResponse.json(
        {
          success: true,
          data: {
            authenticated: false,
            wishlist,
          },
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const wishlist = await getCustomerWishlist(user.id);

    return NextResponse.json(
      {
        success: true,
        data: {
          authenticated: true,
          wishlist,
        },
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

    const ip = getClientIp(request);
    enforceRateLimit(
      `wishlist-write:${user.id}:${ip}`,
      WISHLIST_MAX,
      WISHLIST_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    const wishlist = await addProductToCustomerWishlist(user.id, body);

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
