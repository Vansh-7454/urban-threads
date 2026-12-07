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
  createCustomerAddress,
  listCustomerAddresses,
} from "@/lib/services/addresses";

export const dynamic = "force-dynamic";

const ADDRESS_WRITE_WINDOW_MS = 10 * 60 * 1000;
const ADDRESS_WRITE_MAX = 30;

export async function GET() {
  try {
    const user = await requireApiAuth();
    const addresses = await listCustomerAddresses(user.id);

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

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `address-write:${user.id}:${ip}`,
      ADDRESS_WRITE_MAX,
      ADDRESS_WRITE_WINDOW_MS,
    );

    const body = await parseJsonBody(request);
    const address = await createCustomerAddress(user.id, body);

    return NextResponse.json(
      {
        success: true,
        data: { address },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
