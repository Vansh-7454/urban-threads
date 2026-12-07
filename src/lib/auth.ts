import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";
import {
  generateSecureToken,
  hashOpaqueToken,
  sanitizeRedirectPath,
} from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import type { SessionUser, UserRole } from "@/types";
import {
  toPublicUser,
  type PublicUser,
  type SessionDocument,
  type UserDocument,
} from "@/types/auth";

export const SESSION_COOKIE_NAME = "ut_session" as const;
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SESSION_REMEMBER_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

const BCRYPT_SALT_ROUNDS = 10;
const ACTIVITY_UPDATE_THRESHOLD_MS = 60 * 1000; // 1 minute
const SESSION_CACHE_TTL_MS = 15 * 1000; // 15 seconds

interface CachedSessionEntry {
  session: ValidatedSession;
  cachedUntilMs: number;
}

declare global {
  var __utSessionCache: Map<string, CachedSessionEntry> | undefined;
}

const sessionCache =
  globalThis.__utSessionCache ??
  (globalThis.__utSessionCache = new Map<string, CachedSessionEntry>());

export function invalidateUserSessionCache(userIdHex: string): void {
  for (const [hash, entry] of sessionCache.entries()) {
    if (entry.session.user.id === userIdHex) {
      sessionCache.delete(hash);
    }
  }
}

let cachedDummyPasswordHashPromise: Promise<string> | null = null;

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
}

export interface ValidatedSession {
  sessionId: string;
  expiresAt: string;
  user: PublicUser;
}

/**
 * Standard secure HTTP-only cookie options for session persistence.
 */
export function getSessionCookieOptions(
  maxAge: number = SESSION_MAX_AGE_SECONDS,
): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

/**
 * Hashes a plaintext password using bcryptjs with a strong cost factor.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

/**
 * Compares a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Runs a constant-time dummy password comparison when an email does not exist,
 * mitigating timing-based account enumeration.
 */
export async function verifyDummyPassword(
  plainPassword: string,
): Promise<void> {
  if (!cachedDummyPasswordHashPromise) {
    cachedDummyPasswordHashPromise = bcrypt.hash(
      "ut_dummy_timing_protection_secret",
      BCRYPT_SALT_ROUNDS,
    );
  }
  const dummyHash = await cachedDummyPasswordHashPromise;
  await bcrypt.compare(plainPassword, dummyHash);
}

/**
 * Creates a new database-backed session for `userId` and sets the HTTP-only
 * session cookie. Only the hashed token is persisted in MongoDB.
 */
export async function createSession(
  userId: ObjectId,
  rememberMe = false,
): Promise<{ expiresAt: Date }> {
  const maxAgeSeconds = rememberMe
    ? SESSION_REMEMBER_MAX_AGE_SECONDS
    : SESSION_MAX_AGE_SECONDS;

  const cookieStore = await cookies();
  const previousRawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  const rawToken = generateSecureToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + maxAgeSeconds * 1000);

  const sessions = await getCollection<Omit<SessionDocument, "_id">>(
    COLLECTIONS.SESSIONS,
  );

  if (previousRawToken) {
    try {
      const previousHash = hashOpaqueToken(previousRawToken);
      sessionCache.delete(previousHash);
      await sessions.deleteOne({ tokenHash: previousHash });
    } catch {
      // Ignore invalid legacy token during session rotation
    }
  }

  await sessions.insertOne({
    userId,
    tokenHash,
    expiresAt,
    createdAt: now,
    lastActivityAt: now,
  });

  cookieStore.set(
    SESSION_COOKIE_NAME,
    rawToken,
    getSessionCookieOptions(maxAgeSeconds),
  );

  return { expiresAt };
}

/**
 * Validates a raw session token against MongoDB `sessions` and `users`.
 * Automatically cleans up sessions whose user was deactivated or removed.
 */
export async function validateSession(
  rawToken: string,
): Promise<ValidatedSession | null> {
  if (!rawToken || !isMongoConfigured()) {
    return null;
  }

  let tokenHash: string;
  try {
    tokenHash = hashOpaqueToken(rawToken);
  } catch {
    return null;
  }

  const nowMs = Date.now();
  const cached = sessionCache.get(tokenHash);
  if (cached && cached.cachedUntilMs > nowMs) {
    return cached.session;
  }

  const now = new Date(nowMs);
  const sessions = await getCollection<SessionDocument>(COLLECTIONS.SESSIONS);
  const session = await sessions.findOne({ tokenHash });

  if (!session) {
    sessionCache.delete(tokenHash);
    return null;
  }

  if (session.expiresAt.getTime() <= now.getTime()) {
    sessionCache.delete(tokenHash);
    await sessions.deleteOne({ _id: session._id });
    return null;
  }

  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const user = await users.findOne({ _id: session.userId });

  if (!user || !user.isActive) {
    sessionCache.delete(tokenHash);
    await sessions.deleteOne({ _id: session._id });
    return null;
  }

  if (
    now.getTime() - session.lastActivityAt.getTime() >=
    ACTIVITY_UPDATE_THRESHOLD_MS
  ) {
    void sessions
      .updateOne({ _id: session._id }, { $set: { lastActivityAt: now } })
      .catch(() => { });
  }

  const validated: ValidatedSession = {
    sessionId: session._id.toHexString(),
    expiresAt: session.expiresAt.toISOString(),
    user: toPublicUser(user),
  };

  if (sessionCache.size > 500) {
    sessionCache.clear();
  }
  sessionCache.set(tokenHash, {
    session: validated,
    cachedUntilMs: Math.min(nowMs + SESSION_CACHE_TTL_MS, session.expiresAt.getTime()),
  });

  return validated;
}

/**
 * Request-memoized helper that reads the HTTP-only session cookie and resolves
 * the active database session, or `null` for guests.
 */
export const getSession = cache(async (): Promise<ValidatedSession | null> => {
  if (!isMongoConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  try {
    return await validateSession(rawToken);
  } catch (error) {
    console.error("[Auth] Failed to validate session:", error);
    return null;
  }
});

/**
 * Request-memoized helper returning the authenticated `PublicUser` or `null`.
 */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const session = await getSession();
  return session?.user ?? null;
});

/**
 * Clears the HTTP-only session cookie on the current response.
 */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...getSessionCookieOptions(0),
    maxAge: 0,
  });
}

/**
 * Deletes the current session document in MongoDB (if present) and clears the
 * HTTP-only session cookie.
 */
export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken && isMongoConfigured()) {
    try {
      const tokenHash = hashOpaqueToken(rawToken);
      sessionCache.delete(tokenHash);
      const sessions = await getCollection<SessionDocument>(
        COLLECTIONS.SESSIONS,
      );
      await sessions.deleteOne({ tokenHash });
    } catch (error) {
      console.error("[Auth] Error deleting session from database:", error);
    }
  }

  await clearSessionCookie();
}

/**
 * Revokes all active database sessions belonging to a user (e.g. after password reset).
 */
export async function deleteAllUserSessions(userId: ObjectId): Promise<void> {
  invalidateUserSessionCache(userId.toHexString());
  if (!isMongoConfigured()) return;
  const sessions = await getCollection<SessionDocument>(COLLECTIONS.SESSIONS);
  await sessions.deleteMany({ userId });
}

/**
 * Server Component route guard. Redirects unauthenticated visitors to `/login?next=...`.
 */
export async function requireAuth(
  intendedPath = "/account",
): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    const safeNext = sanitizeRedirectPath(intendedPath, "/account");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return user;
}

/**
 * API Route Handler guard. Throws 401 `ServiceError` if unauthenticated.
 */
export async function requireApiAuth(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ServiceError(
      "UNAUTHORIZED",
      "Authentication required. Please sign in to continue.",
      401,
    );
  }
  return user;
}

/**
 * Role-based authorization helper for server handlers and route guards.
 */
export function hasRequiredRole(
  user: Pick<PublicUser, "role"> | SessionUser | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!user) return false;
  if (allowedRoles.includes(user.role)) return true;
  if (user.role === "super_admin" && allowedRoles.includes("admin")) {
    return true;
  }
  return false;
}

/**
 * Server Component role guard (prepared for future admin routes).
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  intendedPath = "/account",
): Promise<PublicUser> {
  const user = await requireAuth(intendedPath);
  if (!hasRequiredRole(user, allowedRoles)) {
    redirect("/account");
  }
  return user;
}

/**
 * Dedicated Server Component guard for `/admin/*` pages.
 * Allows store owners (`admin`) and platform super admins (`super_admin`).
 * Redirects unauthenticated or unauthorized users to `/admin/login?next=...`.
 */
export async function requireAdminAuth(
  intendedPath = "/admin",
): Promise<PublicUser> {
  const user = await getCurrentUser();
  const safeNext = sanitizeRedirectPath(intendedPath, "/admin");
  if (!user || !hasRequiredRole(user, ["admin", "super_admin"])) {
    redirect(`/admin/login?next=${encodeURIComponent(safeNext)}`);
  }
  return user;
}

/**
 * Dedicated Server Component guard for `/platform/*` super-admin SaaS routes.
 */
export async function requirePlatformAdminAuth(
  intendedPath = "/platform",
): Promise<PublicUser> {
  const user = await getCurrentUser();
  const safeNext = sanitizeRedirectPath(intendedPath, "/platform");
  if (!user) {
    redirect(`/admin/login?next=${encodeURIComponent(safeNext)}`);
  }
  if (!hasRequiredRole(user, ["super_admin"])) {
    redirect("/admin");
  }
  return user;
}

/**
 * API Route Handler role guard (prepared for future admin APIs).
 */
export async function requireApiRole(
  allowedRoles: readonly UserRole[],
): Promise<PublicUser> {
  const user = await requireApiAuth();
  if (!hasRequiredRole(user, allowedRoles)) {
    throw new ServiceError(
      "FORBIDDEN",
      "You do not have permission to perform this action.",
      403,
    );
  }
  return user;
}
