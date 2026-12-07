import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { getAppUrl, isMongoConfigured } from "@/config/env";
import { createSession, hashPassword } from "@/lib/auth";
import { ensurePhase14Indexes } from "@/lib/db/indexes";
import { sendAndRecordEmail } from "@/lib/email/provider";
import { buildStoreOnboardingEmailTemplate } from "@/lib/email/templates/store-onboarding";
import { getCollection } from "@/lib/mongodb";
import { generateSecureToken, hashOpaqueToken } from "@/lib/security";
import { recordAuditLog } from "@/lib/services/audit";
import { ServiceError } from "@/lib/services/errors";
import {
  evaluateStoreLaunchReadiness,
  ensurePrimaryStore,
} from "@/lib/services/stores";
import { formatZodErrors, sanitizeNoSqlPayload } from "@/lib/validation";
import {
  completeOnboardingSchema,
  createOnboardingInviteSchema,
} from "@/lib/validators/saas";
import type { PublicUser, UserDocument } from "@/types/auth";
import type { StoreSettingsDocument } from "@/types/admin";
import {
  serializeOnboardingInvite,
  serializeStore,
  type OnboardingInviteDocument,
  type SerializedOnboardingInvite,
  type SerializedStore,
  type StoreDocument,
  type StoreReadinessReport,
} from "@/types/saas";

export interface CreatedOnboardingInviteResult {
  invite: SerializedOnboardingInvite;
  store: SerializedStore;
  onboardingUrl: string;
  emailConfigured: boolean;
}

export async function createOnboardingInvite(
  superAdmin: PublicUser,
  rawInput: unknown,
): Promise<CreatedOnboardingInviteResult> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Onboarding requires MongoDB configuration.",
      503,
    );
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = createOnboardingInviteSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid onboarding invite details.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePrimaryStore();
  await ensurePhase14Indexes();

  const data = parsed.data;
  const [storesCol, invitesCol, settingsCol] = await Promise.all([
    getCollection<StoreDocument>(COLLECTIONS.STORES),
    getCollection<OnboardingInviteDocument>(COLLECTIONS.ONBOARDING_INVITES),
    getCollection<StoreSettingsDocument>(COLLECTIONS.STORE_SETTINGS),
  ]);

  const existingStore = await storesCol.findOne({ slug: data.storeSlug });
  if (existingStore) {
    throw new ServiceError(
      "CONFLICT",
      `Store slug "${data.storeSlug}" is already in use.`,
      409,
    );
  }

  const now = new Date();
  const storeId = new ObjectId();
  const storeDoc: StoreDocument = {
    _id: storeId,
    name: data.storeName,
    slug: data.storeSlug,
    tagline: `${data.storeName} — Curated Apparel & Style`,
    isPrimary: false,
    status: "ONBOARDING",
    launchStatus: "INCOMPLETE",
    ownerUserId: null,
    ownerEmail: data.ownerEmail,
    ownerName: data.ownerName,
    planCode: data.planCode,
    subscriptionStatus: "TRIAL",
    featureLimitsOverride: null,
    branding: {
      primaryColor: "#4F234B",
      accentColor: "#B8734B",
      logoUrl: "",
      heroTitle: data.storeName,
      heroSubtitle: "Curated contemporary fashion",
    },
    policies: {
      returnPolicy: "",
      shippingPolicy: "",
      privacyPolicy: "",
      termsPolicy: "",
    },
    launchSubmittedAt: null,
    launchApprovedAt: null,
    launchApprovedBy: null,
    launchReviewNotes: null,
    suspendedAt: null,
    suspendedReason: null,
    createdAt: now,
    updatedAt: now,
  };

  await storesCol.insertOne(storeDoc);

  await settingsCol.insertOne({
    _id: new ObjectId(),
    storeId,
    key: `store:${storeId.toHexString()}`,
    storeName: data.storeName,
    tagline: storeDoc.tagline,
    logoUrl: "",
    primaryColor: "#4F234B",
    accentColor: "#B8734B",
    contactEmail: data.ownerEmail,
    contactPhone: "",
    storeAddress: "",
    currency: "INR",
    shippingCharge: 149,
    freeShippingThreshold: 1999,
    lowStockThreshold: 5,
    abandonedCartThresholdHours: 24,
    announcementText: `Welcome to ${data.storeName}`,
    returnPolicy: "",
    shippingPolicy: "",
    privacyPolicy: "",
    termsPolicy: "",
    updatedBy: superAdmin.email,
    updatedAt: now,
  });

  const rawToken = generateSecureToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(
    now.getTime() + data.expiresInHours * 60 * 60 * 1000,
  );
  const onboardingUrl = `${getAppUrl()}/onboarding/${rawToken}`;

  const tpl = buildStoreOnboardingEmailTemplate({
    storeName: data.storeName,
    ownerName: data.ownerName,
    planCode: data.planCode,
    onboardingUrl,
    expiresAtLabel: expiresAt.toUTCString(),
  });

  const emailOutcome = await sendAndRecordEmail({
    dedupeKey: `onboarding-invite:${storeId.toHexString()}:${tokenHash.slice(0, 12)}`,
    template: "store-onboarding",
    category: "transactional",
    to: data.ownerEmail,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
  });

  const inviteDoc: OnboardingInviteDocument = {
    _id: new ObjectId(),
    storeId,
    storeName: data.storeName,
    storeSlug: data.storeSlug,
    ownerEmail: data.ownerEmail,
    ownerName: data.ownerName,
    planCode: data.planCode,
    tokenHash,
    status: "PENDING",
    expiresAt,
    acceptedAt: null,
    revokedAt: null,
    invitedById: superAdmin.id,
    invitedByEmail: superAdmin.email,
    emailSent: emailOutcome.sent,
    emailError: emailOutcome.sent ? null : emailOutcome.errorMessage,
    createdAt: now,
    updatedAt: now,
  };

  await invitesCol.insertOne(inviteDoc);

  await recordAuditLog({
    storeId,
    storeName: data.storeName,
    actor: superAdmin,
    action: "ONBOARDING_INVITE_CREATED",
    resourceType: "onboardingInvite",
    resourceId: inviteDoc._id.toHexString(),
    summary: `Invited ${data.ownerEmail} to onboard store "${data.storeName}" (${data.planCode})`,
    metadata: {
      storeSlug: data.storeSlug,
      planCode: data.planCode,
      expiresAt: expiresAt.toISOString(),
      emailSent: emailOutcome.sent,
    },
  });

  return {
    invite: serializeOnboardingInvite(inviteDoc),
    store: serializeStore(storeDoc),
    onboardingUrl,
    emailConfigured: emailOutcome.configured,
  };
}

export async function listOnboardingInvites(
  limit = 40,
): Promise<SerializedOnboardingInvite[]> {
  if (!isMongoConfigured()) return [];
  await ensurePhase14Indexes();
  const col = await getCollection<OnboardingInviteDocument>(
    COLLECTIONS.ONBOARDING_INVITES,
  );
  const docs = await col
    .find({})
    .sort({ createdAt: -1 })
    .limit(Math.min(100, Math.max(1, limit)))
    .toArray();
  return docs.map(serializeOnboardingInvite);
}

export async function revokeOnboardingInvite(
  superAdmin: PublicUser,
  inviteIdRaw: string,
): Promise<SerializedOnboardingInvite> {
  if (!isMongoConfigured()) {
    throw new ServiceError("INTERNAL_ERROR", "MongoDB is required.", 503);
  }
  if (!ObjectId.isValid(inviteIdRaw)) {
    throw new ServiceError("BAD_REQUEST", "Invalid invite ID.", 400);
  }

  const col = await getCollection<OnboardingInviteDocument>(
    COLLECTIONS.ONBOARDING_INVITES,
  );
  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(inviteIdRaw), status: "PENDING" },
    { $set: { status: "REVOKED", revokedAt: now, updatedAt: now } },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError(
      "NOT_FOUND",
      "Pending onboarding invite not found.",
      404,
    );
  }

  await recordAuditLog({
    storeId: updated.storeId,
    storeName: updated.storeName,
    actor: superAdmin,
    action: "ONBOARDING_INVITE_REVOKED",
    resourceType: "onboardingInvite",
    resourceId: updated._id.toHexString(),
    summary: `Revoked onboarding link for ${updated.ownerEmail}`,
  });

  return serializeOnboardingInvite(updated);
}

export async function getOnboardingInviteDetails(rawToken: string): Promise<{
  invite: SerializedOnboardingInvite;
  store: SerializedStore;
  readiness: StoreReadinessReport;
}> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Onboarding service requires MongoDB.",
      503,
    );
  }

  const trimmed = rawToken.trim();
  if (trimmed.length < 16) {
    throw new ServiceError("NOT_FOUND", "Invalid onboarding link.", 404);
  }

  await ensurePhase14Indexes();
  const tokenHash = hashOpaqueToken(trimmed);
  const [invitesCol, storesCol] = await Promise.all([
    getCollection<OnboardingInviteDocument>(COLLECTIONS.ONBOARDING_INVITES),
    getCollection<StoreDocument>(COLLECTIONS.STORES),
  ]);

  const invite = await invitesCol.findOne({ tokenHash });
  if (!invite) {
    throw new ServiceError(
      "NOT_FOUND",
      "This onboarding link is invalid or has expired.",
      404,
    );
  }

  const serializedInvite = serializeOnboardingInvite(invite);
  if (serializedInvite.status === "REVOKED") {
    throw new ServiceError(
      "FORBIDDEN",
      "This onboarding invitation was revoked by the platform administrator.",
      403,
    );
  }
  if (serializedInvite.status === "EXPIRED") {
    throw new ServiceError(
      "FORBIDDEN",
      "This onboarding link has expired. Request a new invitation link from your platform administrator.",
      403,
    );
  }
  if (serializedInvite.status === "ACCEPTED") {
    throw new ServiceError(
      "CONFLICT",
      "This onboarding link has already been completed. Sign in via /admin/login.",
      409,
    );
  }

  const store = await storesCol.findOne({ _id: invite.storeId });
  if (!store) {
    throw new ServiceError("NOT_FOUND", "Store workspace not found.", 404);
  }

  const readiness = await evaluateStoreLaunchReadiness(store);
  return {
    invite: serializedInvite,
    store: serializeStore(store),
    readiness,
  };
}

export async function completeStoreOnboarding(
  rawToken: string,
  rawInput: unknown,
): Promise<{
  store: SerializedStore;
  readiness: StoreReadinessReport;
  ownerEmail: string;
}> {
  const details = await getOnboardingInviteDetails(rawToken);
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = completeOnboardingSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Please complete all required onboarding fields.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  const data = parsed.data;
  const storeId = new ObjectId(details.store.id);
  const tokenHash = hashOpaqueToken(rawToken.trim());

  const [invitesCol, storesCol, settingsCol, usersCol] = await Promise.all([
    getCollection<OnboardingInviteDocument>(COLLECTIONS.ONBOARDING_INVITES),
    getCollection<StoreDocument>(COLLECTIONS.STORES),
    getCollection<StoreSettingsDocument>(COLLECTIONS.STORE_SETTINGS),
    getCollection<UserDocument>(COLLECTIONS.USERS),
  ]);

  const now = new Date();

  // Atomically claim the invite so concurrent replays cannot duplicate owner creation.
  const claimedInvite = await invitesCol.findOneAndUpdate(
    {
      tokenHash,
      status: "PENDING",
      expiresAt: { $gt: now },
    },
    { $set: { status: "ACCEPTED", acceptedAt: now, updatedAt: now } },
    { returnDocument: "after" },
  );

  if (!claimedInvite) {
    throw new ServiceError(
      "CONFLICT",
      "This onboarding invite is no longer active.",
      409,
    );
  }

  const ownerEmail = details.invite.ownerEmail.toLowerCase();
  const passwordHash = await hashPassword(data.password);
  const fullName = `${data.ownerFirstName} ${data.ownerLastName}`.trim();

  const existingUser = await usersCol.findOne({ email: ownerEmail });
  let ownerUserId: ObjectId;
  if (existingUser) {
    if (
      existingUser.role === "super_admin" ||
      (existingUser.storeId && !existingUser.storeId.equals(storeId))
    ) {
      throw new ServiceError(
        "CONFLICT",
        "Owner email already belongs to another store or super-admin account.",
        409,
      );
    }
    ownerUserId = existingUser._id;
    await usersCol.updateOne(
      { _id: ownerUserId },
      {
        $set: {
          firstName: data.ownerFirstName,
          lastName: data.ownerLastName,
          fullName,
          phone: data.ownerPhone,
          passwordHash,
          role: "admin",
          storeId,
          isActive: true,
          isEmailVerified: true,
          updatedAt: now,
        },
      },
    );
  } else {
    ownerUserId = new ObjectId();
    await usersCol.insertOne({
      _id: ownerUserId,
      firstName: data.ownerFirstName,
      lastName: data.ownerLastName,
      fullName,
      email: ownerEmail,
      phone: data.ownerPhone,
      passwordHash,
      role: "admin",
      storeId,
      isActive: true,
      isEmailVerified: true,
      isPhoneVerified: false,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });
  }

  const updatedStore = await storesCol.findOneAndUpdate(
    { _id: storeId },
    {
      $set: {
        name: data.storeName,
        tagline: data.tagline,
        ownerUserId,
        ownerName: fullName,
        status: "ONBOARDING",
        launchStatus: "INCOMPLETE",
        branding: {
          primaryColor: data.primaryColor,
          accentColor: data.accentColor,
          logoUrl: data.logoUrl,
          heroTitle: data.storeName,
          heroSubtitle: data.tagline,
        },
        policies: {
          returnPolicy: data.returnPolicy,
          shippingPolicy: data.shippingPolicy,
          privacyPolicy: data.privacyPolicy,
          termsPolicy: data.termsPolicy,
        },
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  await settingsCol.findOneAndUpdate(
    { key: `store:${storeId.toHexString()}` },
    {
      $set: {
        storeId,
        key: `store:${storeId.toHexString()}`,
        storeName: data.storeName,
        tagline: data.tagline,
        logoUrl: data.logoUrl,
        primaryColor: data.primaryColor,
        accentColor: data.accentColor,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        storeAddress: data.storeAddress,
        currency: "INR",
        shippingCharge: data.shippingCharge,
        freeShippingThreshold: data.freeShippingThreshold,
        lowStockThreshold: 5,
        abandonedCartThresholdHours: 24,
        announcementText: data.announcementText,
        returnPolicy: data.returnPolicy,
        shippingPolicy: data.shippingPolicy,
        privacyPolicy: data.privacyPolicy,
        termsPolicy: data.termsPolicy,
        updatedBy: ownerEmail,
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  await createSession(ownerUserId, true);

  await recordAuditLog({
    storeId,
    storeName: data.storeName,
    actor: {
      id: ownerUserId.toHexString(),
      email: ownerEmail,
      fullName,
      role: "admin",
    },
    action: "ONBOARDING_COMPLETED",
    resourceType: "store",
    resourceId: storeId.toHexString(),
    summary: `Completed initial store setup & owner provisioning for "${data.storeName}"`,
    metadata: { storeSlug: details.store.slug },
  });

  const storeDoc = updatedStore ?? (await storesCol.findOne({ _id: storeId }));
  if (!storeDoc) {
    throw new ServiceError("INTERNAL_ERROR", "Store update failed.", 500);
  }
  const readiness = await evaluateStoreLaunchReadiness(storeDoc);

  return {
    store: serializeStore(storeDoc),
    readiness,
    ownerEmail,
  };
}
