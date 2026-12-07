import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import type { z } from "zod";
import { COLLECTIONS } from "@/config/database";
import { isEmailProviderConfigured, isMongoConfigured } from "@/config/env";
import {
  clearSessionCookie,
  createSession,
  deleteAllUserSessions,
  hashPassword,
  invalidateUserSessionCache,
  verifyDummyPassword,
  verifyPassword,
} from "@/lib/auth";
import { ensureAuthIndexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import {
  notifyCustomerRegistered,
  notifyPasswordResetRequested,
} from "@/lib/notifications/dispatcher";
import { generateSecureToken, hashOpaqueToken } from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  forgotPasswordSchema,
  loginCustomerSchema,
  registerCustomerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "@/lib/validators/auth";
import {
  toPublicUser,
  type PasswordResetTokenDocument,
  type PublicUser,
  type UserDocument,
} from "@/types/auth";

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

async function assertAuthReady(): Promise<void> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Customer authentication requires MongoDB configuration. Please set MONGODB_URI in your environment.",
      503,
    );
  }
  await ensureAuthIndexes();
}

function parseInput<T>(schema: z.ZodType<T>, rawInput: unknown): T {
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = schema.safeParse(sanitized);
  if (!parsed.success) {
    const formatted = formatZodErrors(parsed.error);
    const firstIssue =
      parsed.error.issues[0]?.message ??
      "Please check the highlighted fields and try again.";
    throw new ServiceError("VALIDATION_ERROR", firstIssue, 400, formatted);
  }
  return parsed.data;
}

function buildPhoneMatchVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (!digits) return [phone];
  return Array.from(
    new Set([digits, `+91${digits}`, `+91 ${digits}`, `91${digits}`, `0${digits}`]),
  );
}

/**
 * Registers a new customer account (`role: "customer"`), hashes the password,
 * creates an HTTP-only database session, and returns the public user DTO.
 */
export async function registerCustomer(rawInput: unknown): Promise<PublicUser> {
  const data = parseInput(registerCustomerSchema, rawInput);
  await assertAuthReady();

  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const phoneVariants = buildPhoneMatchVariants(data.phone);
  const existingMatches = await users
    .find(
      {
        $or: [{ email: data.email }, { phone: { $in: phoneVariants } }],
      },
      { projection: { _id: 1, email: 1, phone: 1 } },
    )
    .toArray();

  if (existingMatches.length > 0) {
    const emailTaken = existingMatches.some((u) => u.email === data.email);
    const phoneTaken = existingMatches.some((u) =>
      phoneVariants.includes((u.phone ?? "").trim()),
    );

    const conflictDetails: Record<string, string[]> = {};
    if (emailTaken) {
      conflictDetails.email = [
        "An account with this email address already exists",
      ];
    }
    if (phoneTaken) {
      conflictDetails.phone = [
        "This mobile number is already registered with another account",
      ];
    }

    const message =
      emailTaken && phoneTaken
        ? "An account with this email address and mobile number already exists."
        : phoneTaken
          ? "This mobile number is already registered with another account."
          : "An account with this email address already exists.";

    throw new ServiceError("CONFLICT", message, 409, conflictDetails);
  }

  const passwordHash = await hashPassword(data.password);
  const now = new Date();
  const firstName = data.firstName.trim();
  const lastName = data.lastName.trim();
  const fullName = `${firstName} ${lastName}`.replace(/\s+/g, " ").trim();

  const userDoc: UserDocument = {
    _id: new ObjectId(),
    firstName,
    lastName,
    fullName,
    email: data.email,
    phone: data.phone,
    passwordHash,
    role: "customer",
    isActive: true,
    isEmailVerified: false,
    isPhoneVerified: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  try {
    await users.insertOne(userDoc);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const keyPattern = (error.keyPattern ?? {}) as Record<string, unknown>;
      const isPhoneDuplicate =
        "phone" in keyPattern || error.message.includes("idx_users_phone_unique");

      if (isPhoneDuplicate) {
        throw new ServiceError(
          "CONFLICT",
          "This mobile number is already registered with another account.",
          409,
          {
            phone: [
              "This mobile number is already registered with another account",
            ],
          },
        );
      }

      throw new ServiceError(
        "CONFLICT",
        "An account with this email address already exists.",
        409,
        { email: ["An account with this email address already exists"] },
      );
    }
    throw error;
  }

  await createSession(userDoc._id, false);

  const publicUser = toPublicUser(userDoc);
  void notifyCustomerRegistered(publicUser);

  return publicUser;
}

/**
 * Authenticates an existing active customer, updates `lastLoginAt`, creates
 * an HTTP-only database session, and returns the public user DTO.
 */
export async function loginCustomer(rawInput: unknown): Promise<PublicUser> {
  const data = parseInput(loginCustomerSchema, rawInput);
  await assertAuthReady();

  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const user = await users.findOne({ email: data.email });

  if (!user) {
    await verifyDummyPassword(data.password);
    throw new ServiceError("UNAUTHORIZED", "Invalid email or password.", 401);
  }

  const isPasswordValid = await verifyPassword(
    data.password,
    user.passwordHash,
  );
  if (!isPasswordValid) {
    throw new ServiceError("UNAUTHORIZED", "Invalid email or password.", 401);
  }

  if (!user.isActive) {
    throw new ServiceError(
      "FORBIDDEN",
      "This account is currently inactive. Please contact customer support.",
      403,
    );
  }

  const now = new Date();
  await Promise.all([
    users.updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: now, updatedAt: now } },
    ),
    createSession(user._id, data.rememberMe),
  ]);

  return toPublicUser({
    ...user,
    lastLoginAt: now,
    updatedAt: now,
  });
}

/**
 * Authenticates an authorized administrator (`role === "admin"`) and creates
 * a server-validated HTTP-only session cookie. Rejects ordinary customer accounts.
 */
export async function loginAdmin(rawInput: unknown): Promise<PublicUser> {
  const data = parseInput(loginCustomerSchema, rawInput);
  await assertAuthReady();

  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const user = await users.findOne({ email: data.email });

  if (!user) {
    await verifyDummyPassword(data.password);
    throw new ServiceError("UNAUTHORIZED", "Invalid email or password.", 401);
  }

  const isPasswordValid = await verifyPassword(
    data.password,
    user.passwordHash,
  );
  if (!isPasswordValid) {
    throw new ServiceError("UNAUTHORIZED", "Invalid email or password.", 401);
  }

  if (!user.isActive) {
    throw new ServiceError(
      "FORBIDDEN",
      "This account has been deactivated.",
      403,
    );
  }

  if (user.role !== "admin" && user.role !== "super_admin") {
    throw new ServiceError(
      "FORBIDDEN",
      "Administrator privileges are required to sign in to the Studio Admin console.",
      403,
    );
  }

  const now = new Date();
  await Promise.all([
    users.updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: now, updatedAt: now } },
    ),
    createSession(user._id, data.rememberMe),
  ]);

  return toPublicUser({
    ...user,
    lastLoginAt: now,
    updatedAt: now,
  });
}

/**
 * Updates editable profile fields (`firstName`, `lastName`, `phone`) for the
 * currently authenticated user. Never trusts a client-supplied user ID.
 */
export async function updateCustomerProfile(
  authenticatedUserId: string,
  rawInput: unknown,
): Promise<PublicUser> {
  const data = parseInput(updateProfileSchema, rawInput);
  await assertAuthReady();

  if (!ObjectId.isValid(authenticatedUserId)) {
    throw new ServiceError("UNAUTHORIZED", "Invalid session identity.", 401);
  }

  const firstName = data.firstName.trim();
  const lastName = data.lastName.trim();
  const fullName = `${firstName} ${lastName}`.replace(/\s+/g, " ").trim();
  const now = new Date();

  const userObjectId = new ObjectId(authenticatedUserId);
  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);

  const phoneVariants = buildPhoneMatchVariants(data.phone);
  const conflictingPhoneOwner = await users.findOne(
    {
      _id: { $ne: userObjectId },
      phone: { $in: phoneVariants },
    },
    { projection: { _id: 1 } },
  );

  if (conflictingPhoneOwner) {
    throw new ServiceError(
      "CONFLICT",
      "This mobile number is already registered with another account.",
      409,
      {
        phone: [
          "This mobile number is already registered with another account",
        ],
      },
    );
  }

  let updated: UserDocument | null;
  try {
    updated = await users.findOneAndUpdate(
      { _id: userObjectId, isActive: true },
      {
        $set: {
          firstName,
          lastName,
          fullName,
          phone: data.phone,
          updatedAt: now,
        },
      },
      { returnDocument: "after" },
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ServiceError(
        "CONFLICT",
        "This mobile number is already registered with another account.",
        409,
        {
          phone: [
            "This mobile number is already registered with another account",
          ],
        },
      );
    }
    throw error;
  }

  if (!updated) {
    throw new ServiceError(
      "UNAUTHORIZED",
      "Your account could not be found or is no longer active.",
      401,
    );
  }

  invalidateUserSessionCache(authenticatedUserId);
  return toPublicUser(updated);
}

export interface ForgotPasswordResult {
  emailDeliveryConfigured: boolean;
  message: string;
}

/**
 * Creates a hashed, short-lived password reset token for an active account
 * without revealing whether the submitted email exists.
 * Never pretends an email was sent when SMTP is unconfigured, and never exposes
 * raw reset tokens in API responses.
 */
export async function requestPasswordReset(
  rawInput: unknown,
): Promise<ForgotPasswordResult> {
  const data = parseInput(forgotPasswordSchema, rawInput);
  await assertAuthReady();

  const emailConfigured = isEmailProviderConfigured();
  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const resetTokens = await getCollection<
    Omit<PasswordResetTokenDocument, "_id">
  >(COLLECTIONS.PASSWORD_RESET_TOKENS);

  const user = await users.findOne(
    { email: data.email, isActive: true },
    { projection: { _id: 1, email: 1, firstName: 1, fullName: 1 } },
  );

  let deliveryFailed = false;

  if (user) {
    // Invalidate any prior unused tokens for this user before issuing a fresh one.
    await resetTokens.deleteMany({ userId: user._id, usedAt: null });

    const rawToken = generateSecureToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

    await resetTokens.insertOne({
      userId: user._id,
      tokenHash,
      expiresAt,
      usedAt: null,
      createdAt: now,
    });

    if (emailConfigured) {
      const outcome = await notifyPasswordResetRequested({
        userIdHex: user._id.toHexString(),
        customerName: user.firstName || user.fullName || "Customer",
        email: user.email,
        rawToken,
        dedupeSuffix: tokenHash.slice(0, 16),
        expiresMinutes: 30,
      });

      if (!outcome.sent && !outcome.duplicateSkipped) {
        deliveryFailed = true;
      }
    }
  }

  if (!emailConfigured) {
    return {
      emailDeliveryConfigured: false,
      message:
        "Password reset token generation is active, but outbound email delivery (Resend) is not yet configured in this environment. Set RESEND_API_KEY and EMAIL_FROM to send reset links.",
    };
  }

  if (deliveryFailed) {
    return {
      emailDeliveryConfigured: false,
      message:
        "We generated your reset request, but our email provider could not deliver the message right now. Please try again shortly or contact support.",
    };
  }

  return {
    emailDeliveryConfigured: true,
    message:
      "If an active account matches that email address, password reset instructions have been sent.",
  };
}

/**
 * Verifies a single-use password reset token, updates the customer's bcrypt
 * password hash, and revokes all existing sessions for that account.
 */
export async function resetCustomerPassword(rawInput: unknown): Promise<void> {
  const data = parseInput(resetPasswordSchema, rawInput);
  await assertAuthReady();

  const tokenHash = hashOpaqueToken(data.token);
  const now = new Date();

  const resetTokens = await getCollection<PasswordResetTokenDocument>(
    COLLECTIONS.PASSWORD_RESET_TOKENS,
  );

  // Atomically mark the token used so concurrent requests cannot reuse it.
  const consumedToken = await resetTokens.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: { usedAt: now },
    },
    { returnDocument: "after" },
  );

  if (!consumedToken) {
    throw new ServiceError(
      "BAD_REQUEST",
      "This password reset link is invalid or has expired. Please request a new reset link.",
      400,
    );
  }

  const users = await getCollection<UserDocument>(COLLECTIONS.USERS);
  const user = await users.findOne({
    _id: consumedToken.userId,
    isActive: true,
  });

  if (!user) {
    throw new ServiceError(
      "BAD_REQUEST",
      "Unable to reset password for this account.",
      400,
    );
  }

  const newPasswordHash = await hashPassword(data.password);

  await Promise.all([
    users.updateOne(
      { _id: user._id },
      { $set: { passwordHash: newPasswordHash, updatedAt: now } },
    ),
    resetTokens.deleteMany({ userId: user._id, usedAt: null }),
    deleteAllUserSessions(user._id),
    clearSessionCookie(),
  ]);
}
