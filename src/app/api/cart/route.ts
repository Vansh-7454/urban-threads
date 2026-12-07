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
  addCustomerCartItem,
  buildEmptyHydratedCart,
  clearCustomerCart,
  getCustomerCart,
} from "@/lib/services/cart";

export const dynamic = "force-dynamic";

const CART_MUTATION_WINDOW_MS = 5 * 60 * 1000;
const CART_MUTATION_MAX = 80;

export async function GET(request: NextRequest) {
  try {
    const storeParam = request.nextUrl.searchParams.get("store");
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: true,
          data: {
            authenticated: false,
            cart: buildEmptyHydratedCart(),
          },
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const cart = await getCustomerCart(user.id, [], storeParam);

    return NextResponse.json(
      {
        success: true,
        data: {
          authenticated: true,
          cart,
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
      `cart-write:${user.id}:${ip}`,
      CART_MUTATION_MAX,
      CART_MUTATION_WINDOW_MS,
    );

    const storeParam = request.nextUrl.searchParams.get("store");
    const body = await parseJsonBody(request);
    const cart = await addCustomerCartItem(user.id, body, storeParam);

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

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `cart-write:${user.id}:${ip}`,
      CART_MUTATION_MAX,
      CART_MUTATION_WINDOW_MS,
    );

    const storeParam = request.nextUrl.searchParams.get("store");
    const cart = await clearCustomerCart(user.id, storeParam);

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
