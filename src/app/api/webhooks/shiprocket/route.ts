import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/security";
import { processShiprocketWebhook } from "@/lib/services/shipping";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(
      `webhook-shiprocket:${getClientIp(request)}`,
      120,
      60 * 1000,
    );

    const rawBody = await request.text();
    const apiKeyHeader = request.headers.get("x-api-key");
    const hmacSignatureHeader = request.headers.get("x-shiprocket-signature");

    const result = await processShiprocketWebhook({
      rawBody,
      apiKeyHeader,
      hmacSignatureHeader,
    });

    return NextResponse.json(
      { success: true, data: result },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
