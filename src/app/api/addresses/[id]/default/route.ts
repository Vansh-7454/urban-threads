import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { setDefaultCustomerAddress } from "@/lib/services/addresses";

export const dynamic = "force-dynamic";

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX = 40;

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `address-default:${user.id}:${ip}`,
      DEFAULT_MAX,
      DEFAULT_WINDOW_MS,
    );

    const { id } = await context.params;
    const addresses = await setDefaultCustomerAddress(user.id, id);

    return NextResponse.json(
      {
        success: true,
        data: { addresses },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
