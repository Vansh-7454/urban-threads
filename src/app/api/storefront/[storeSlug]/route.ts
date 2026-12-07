import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { getActiveCategories } from "@/lib/services/categories";
import { ServiceError } from "@/lib/services/errors";
import { queryActiveProducts } from "@/lib/services/products";
import { getStoreBySlug } from "@/lib/services/stores";
import { serializeStore } from "@/types/saas";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ storeSlug: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { storeSlug } = await context.params;
    const store = await getStoreBySlug(storeSlug);
    if (!store) {
      throw new ServiceError("NOT_FOUND", "Storefront not found.", 404);
    }
    if (store.status === "SUSPENDED") {
      throw new ServiceError(
        "FORBIDDEN",
        "This storefront is currently unavailable.",
        403,
      );
    }

    const [settings, categories, productRes] = await Promise.all([
      getStoreSettings(store.slug),
      getActiveCategories(store.slug),
      queryActiveProducts({ store: store.slug, page: 1, limit: 24 }),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          store: serializeStore(store),
          settings,
          categories,
          products: productRes.products,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/storefront/[storeSlug]" });
  }
}
