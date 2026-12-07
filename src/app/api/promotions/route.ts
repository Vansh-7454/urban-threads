import { type NextRequest, NextResponse } from "next/server";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { getActiveStorefrontCampaigns } from "@/lib/services/campaigns";
import { CAMPAIGN_PLACEMENTS, type CampaignPlacement } from "@/types/phase11";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const rawPlacement = request.nextUrl.searchParams.get("placement");
    const placement =
      rawPlacement &&
      CAMPAIGN_PLACEMENTS.includes(rawPlacement as CampaignPlacement)
        ? (rawPlacement as CampaignPlacement)
        : undefined;

    const campaigns = await getActiveStorefrontCampaigns(placement);
    return NextResponse.json(
      { success: true, data: { campaigns } },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
