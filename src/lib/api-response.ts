import { type NextRequest, NextResponse } from "next/server";
import { ServiceError } from "@/lib/services/errors";
import { recordPlatformError } from "@/lib/services/reliability";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
} as const;

export async function parseJsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ServiceError(
      "BAD_REQUEST",
      "Invalid JSON payload in request body.",
      400,
    );
  }
}

export function handleApiError(error: unknown, context?: { path?: string }) {
  if (error instanceof ServiceError) {
    if (error.status >= 500) {
      void recordPlatformError({
        source: "api",
        severity: "error",
        operation: "API_SERVICE_5XX",
        errorCode: error.code,
        message: error.message,
        requestPath: context?.path ?? null,
        retryable: false,
      });
    }
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status, headers: NO_STORE_HEADERS },
    );
  }

  console.error("[API Error]", error);
  void recordPlatformError({
    source: "api",
    severity: "critical",
    operation: "UNHANDLED_API_EXCEPTION",
    errorCode: "INTERNAL_ERROR",
    message: error instanceof Error ? error.message : "Unknown internal exception",
    requestPath: context?.path ?? null,
    retryable: false,
  });

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to process request right now. Please try again later.",
      },
    },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}
