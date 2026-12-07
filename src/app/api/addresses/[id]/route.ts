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
  deleteCustomerAddress,
  getCustomerAddressById,
  updateCustomerAddress,
} from "@/lib/services/addresses";

export const dynamic = "force-dynamic";

const ADDRESS_MUTATION_WINDOW_MS = 10 * 60 * 1000;
const ADDRESS_MUTATION_MAX = 40;

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiAuth();
    const { id } = await context.params;
    const address = await getCustomerAddressById(user.id, id);

    return NextResponse.json(
      {
        success: true,
        data: { address },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireApiAuth();

    const ip = getClientIp(request);
    enforceRateLimit(
      `address-mutate:${user.id}:${ip}`,
      ADDRESS_MUTATION_MAX,
      ADDRESS_MUTATION_WINDOW_MS,
    );

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const address = await updateCustomerAddress(user.id, id, body);

    return NextResponse.json(
      {
        success: true,
        data: { address },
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
      `address-mutate:${user.id}:${ip}`,
      ADDRESS_MUTATION_MAX,
      ADDRESS_MUTATION_WINDOW_MS,
    );

    const { id } = await context.params;
    const result = await deleteCustomerAddress(user.id, id);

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
