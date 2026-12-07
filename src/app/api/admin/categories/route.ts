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
import { createCategory, listAdminCategories } from "@/lib/services/categories";
import type { CreateCategoryInput } from "@/lib/validators/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireApiRole(["admin"]);
    const categories = await listAdminCategories(admin);

    return NextResponse.json(
      {
        success: true,
        data: { categories },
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
      `admin-categories:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const body = (await parseJsonBody(request)) as CreateCategoryInput;
    const category = await createCategory(body, admin);

    return NextResponse.json(
      {
        success: true,
        data: { category },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
