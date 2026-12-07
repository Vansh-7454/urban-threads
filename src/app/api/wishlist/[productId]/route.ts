import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { removeProductFromCustomerWishlist } from "@/lib/services/wishlist";

export const dynamic = "force-dynamic";

const WISHLIST_DELETE_WINDOW_MS = 5 * 60 * 1000;
const WISHLIST_DELETE_MAX = 80;

interface RouteContext {
  params: Promise<{ productId: string }>;
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `wishlist-delete:${user.id}:${ip}`,
      WISHLIST_DELETE_MAX,
      WISHLIST_DELETE_WINDOW_MS,
    );

    const { productId } = await context.params;
    const wishlist = await removeProductFromCustomerWishlist(
      user.id,
      productId,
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
