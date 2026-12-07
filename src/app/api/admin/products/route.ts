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
import { createProduct, listAdminProducts } from "@/lib/services/products";
import type { CreateProductInput } from "@/lib/validators/catalog";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireApiRole(["admin"]);
    const params = request.nextUrl.searchParams;
    const result = await listAdminProducts(
      {
        page: params.get("page") ?? undefined,
        limit: params.get("limit") ?? undefined,
        search: params.get("search") ?? undefined,
        categoryId: params.get("categoryId") ?? undefined,
        status: params.get("status") ?? undefined,
      },
      admin,
    );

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

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-products:${admin.id}:${getClientIp(request)}`,
      60,
      10 * 60 * 1000,
    );

    const body = (await parseJsonBody(request)) as CreateProductInput;
    const product = await createProduct(body, admin);

    return NextResponse.json(
      {
        success: true,
        data: { product },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
