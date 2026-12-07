import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/auth";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { renderOrderInvoiceHtml } from "@/lib/services/invoice";
import {
  getAdminOrderByNumber,
  getCustomerOrderByNumber,
} from "@/lib/services/orders";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ orderNumber: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiAuth();
    const { orderNumber } = await context.params;

    const [order, settings] = await Promise.all([
      user.role === "admin" || user.role === "super_admin"
        ? getAdminOrderByNumber(orderNumber, user)
        : getCustomerOrderByNumber(user.id, orderNumber),
      getStoreSettings(user.storeId ?? null),
    ]);

    const html = renderOrderInvoiceHtml(order, settings);
    return new NextResponse(html, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
