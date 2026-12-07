import { NextResponse } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/api-response";
import { getPublicHealthStatus } from "@/lib/services/reliability";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPublicHealthStatus();
  const httpStatus = status.status === "ok" ? 200 : 503;

  return NextResponse.json(
    {
      success: status.status === "ok",
      data: status,
    },
    { status: httpStatus, headers: NO_STORE_HEADERS },
  );
}
