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
  removeCustomerCartItem,
  updateCustomerCartItemQuantity,
} from "@/lib/services/cart";

export const dynamic = "force-dynamic";

const CART_ITEM_WINDOW_MS = 5 * 60 * 1000;
const CART_ITEM_MAX = 100;

interface RouteContext {
  params: Promise<{ itemId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `cart-item:${user.id}:${ip}`,
      CART_ITEM_MAX,
      CART_ITEM_WINDOW_MS,
    );

    const { itemId } = await context.params;
    const storeParam = request.nextUrl.searchParams.get("store");
    const body = await parseJsonBody(request);
    const cart = await updateCustomerCartItemQuantity(
      user.id,
      itemId,
      body,
      storeParam,
    );

    return NextResponse.json(
      {
        success: true,
        data: { cart },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `cart-item:${user.id}:${ip}`,
      CART_ITEM_MAX,
      CART_ITEM_WINDOW_MS,
    );

    const { itemId } = await context.params;
    const storeParam = request.nextUrl.searchParams.get("store");
    const cart = await removeCustomerCartItem(user.id, itemId, storeParam);

    return NextResponse.json(
      {
        success: true,
        data: { cart },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
