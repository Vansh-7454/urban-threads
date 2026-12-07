import { type NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { assertSameOrigin, enforceRateLimit, getClientIp } from "@/lib/security";
import {
  completeStoreOnboarding,
  getOnboardingInviteDetails,
} from "@/lib/services/onboarding";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const details = await getOnboardingInviteDetails(token);
    return NextResponse.json(
      { success: true, data: details },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/onboarding/[token]" });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    enforceRateLimit(
      `onboarding-complete:${getClientIp(request)}`,
      15,
      15 * 60 * 1000,
    );

    const { token } = await context.params;
    const body = await parseJsonBody(request);
    const result = await completeStoreOnboarding(token, body);

    return NextResponse.json(
      { success: true, data: result },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error, { path: "/api/onboarding/[token]" });
  }
}
