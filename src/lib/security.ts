import "server-only";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { ServiceError } from "@/lib/services/errors";

/**
 * Generates a cryptographically secure URL-safe random token.
 */
export function generateSecureToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

/**
 * Hashes an opaque session or password-reset token before storing or querying
 * in MongoDB so raw tokens never touch the database.
 */
export function hashOpaqueToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 32) {
    return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET (>= 32 characters) must be configured in production",
    );
  }

  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Verifies same-origin for state-changing requests (CSRF defense-in-depth
 * alongside SameSite=Lax cookies).
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!origin || !host) {
    // Allow same-origin requests without Origin header only in non-browser tests;
    // browsers always attach Origin on POST/PATCH/DELETE fetch requests.
    if (process.env.NODE_ENV === "production" && !origin) {
      throw new ServiceError("FORBIDDEN", "Missing request origin", 403);
    }
    return;
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ServiceError("FORBIDDEN", "Invalid request origin", 403);
  }

  if (originHost.toLowerCase() !== host.toLowerCase()) {
    throw new ServiceError("FORBIDDEN", "Cross-origin request rejected", 403);
  }
}

interface RateLimitBucket {
  timestamps: number[];
}

declare global {
  var __urbanThreadsRateLimits: Map<string, RateLimitBucket> | undefined;
}

function getRateLimitStore(): Map<string, RateLimitBucket> {
  if (!globalThis.__urbanThreadsRateLimits) {
    globalThis.__urbanThreadsRateLimits = new Map();
  }
  return globalThis.__urbanThreadsRateLimits;
}

/**
 * Extracts best-effort client IP for rate-limiting keys.
 */
export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

/**
 * Enforces a sliding-window rate limit per key. Throws 429 ServiceError when exceeded.
 */
export function enforceRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): void {
  const store = getRateLimitStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  // Periodic cleanup to keep memory bounded
  if (store.size > 5000) {
    for (const [k, bucket] of store.entries()) {
      const active = bucket.timestamps.filter((t) => t > cutoff);
      if (active.length === 0) store.delete(k);
      else bucket.timestamps = active;
    }
  }

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    throw new ServiceError(
      "RATE_LIMITED",
      "Too many attempts. Please wait a few minutes before trying again.",
      429,
    );
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
}

/**
 * Validates and normalizes a post-login redirect path to prevent open redirects.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/account",
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }
  return trimmed;
}
