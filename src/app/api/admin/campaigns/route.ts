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
  createAdminCampaign,
  listAdminCampaigns,
} from "@/lib/services/campaigns";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(["admin"]);
    const campaigns = await listAdminCampaigns();
    return NextResponse.json(
      { success: true, data: { campaigns } },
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
      `admin-campaigns:${admin.id}:${getClientIp(request)}`,
      40,
      10 * 60 * 1000,
    );

    const body = await parseJsonBody(request);
    const campaign = await createAdminCampaign(body);

    return NextResponse.json(
      { success: true, data: { campaign } },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
