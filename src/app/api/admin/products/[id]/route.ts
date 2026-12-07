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
  deleteOrArchiveAdminProduct,
  getAdminProductById,
  updateProduct,
} from "@/lib/services/products";
import type { UpdateProductInput } from "@/lib/validators/catalog";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireApiRole(["admin"]);
    const { id } = await context.params;
    const product = await getAdminProductById(id, admin);

    return NextResponse.json(
      {
        success: true,
        data: { product },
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
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-products:${admin.id}:${getClientIp(request)}`,
      80,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const body = (await parseJsonBody(request)) as UpdateProductInput;
    const product = await updateProduct(id, body, admin);

    return NextResponse.json(
      {
        success: true,
        data: { product },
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
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-products:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const { id } = await context.params;
    const result = await deleteOrArchiveAdminProduct(id, admin);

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
