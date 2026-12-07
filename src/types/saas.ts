import type { ObjectId } from "mongodb";
import type { UserRole } from "@/types";

export const STORE_STATUSES = [
  "ONBOARDING",
  "PENDING_REVIEW",
  "ACTIVE",
  "SUSPENDED",
] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

export const STORE_LAUNCH_STATUSES = [
  "INCOMPLETE",
  "READY_FOR_REVIEW",
  "PENDING_REVIEW",
  "NEEDS_CHANGES",
  "LIVE",
] as const;
export type StoreLaunchStatus = (typeof STORE_LAUNCH_STATUSES)[number];

export const SAAS_PLAN_CODES = ["STARTER", "GROWTH", "ENTERPRISE"] as const;
export type SaasPlanCode = (typeof SAAS_PLAN_CODES)[number];

export const SUBSCRIPTION_STATUSES = [
  "TRIAL",
  "ACTIVE",
  "PAST_DUE",
  "SUSPENDED",
  "MANUAL_ENTERPRISE",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export interface SaasPlanLimits {
  maxProducts: number;
  maxCategories: number;
  maxMonthlyOrders: number;
  maxAdminUsers: number;
  customBrandingEnabled: boolean;
  customShippingProviderEnabled: boolean;
  auditLogRetentionDays: number;
}

export interface SaasPlanDocument {
  _id: ObjectId;
  code: SaasPlanCode;
  name: string;
  description: string;
  monthlyPriceInr: number;
  isActive: boolean;
  limits: SaasPlanLimits;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedSaasPlan {
  id: string;
  code: SaasPlanCode;
  name: string;
  description: string;
  monthlyPriceInr: number;
  isActive: boolean;
  limits: SaasPlanLimits;
  updatedAt: string;
}

export function serializeSaasPlan(doc: SaasPlanDocument): SerializedSaasPlan {
  return {
    id: doc._id.toHexString(),
    code: doc.code,
    name: doc.name,
    description: doc.description,
    monthlyPriceInr: doc.monthlyPriceInr,
    isActive: doc.isActive,
    limits: doc.limits,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export interface StoreBranding {
  primaryColor: string;
  accentColor: string;
  logoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
}

export interface StorePolicies {
  returnPolicy: string;
  shippingPolicy: string;
  privacyPolicy: string;
  termsPolicy: string;
}

export interface StoreDocument {
  _id: ObjectId;
  name: string;
  slug: string;
  tagline: string;
  isPrimary: boolean;
  status: StoreStatus;
  launchStatus: StoreLaunchStatus;
  ownerUserId: ObjectId | null;
  ownerEmail: string | null;
  ownerName: string | null;
  planCode: SaasPlanCode;
  subscriptionStatus: SubscriptionStatus;
  featureLimitsOverride?: Partial<SaasPlanLimits> | null;
  branding: StoreBranding;
  policies: StorePolicies;
  launchSubmittedAt: Date | null;
  launchApprovedAt: Date | null;
  launchApprovedBy: string | null;
  launchReviewNotes: string | null;
  suspendedAt: Date | null;
  suspendedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreReadinessCheck {
  key:
    | "branding"
    | "catalog"
    | "contact"
    | "shipping"
    | "policies"
    | "adminAccount";
  label: string;
  description: string;
  completed: boolean;
  missingDetails: string[];
  fixHref: string;
}

export interface StoreReadinessReport {
  ready: boolean;
  completedCount: number;
  totalCount: number;
  percentage: number;
  checks: StoreReadinessCheck[];
}

export interface StoreUsageReport {
  productsCount: number;
  categoriesCount: number;
  monthlyOrdersCount: number;
  adminUsersCount: number;
  limits: SaasPlanLimits;
}

export interface SerializedStore {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  isPrimary: boolean;
  status: StoreStatus;
  launchStatus: StoreLaunchStatus;
  ownerUserId: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  planCode: SaasPlanCode;
  subscriptionStatus: SubscriptionStatus;
  branding: StoreBranding;
  policies: StorePolicies;
  launchSubmittedAt: string | null;
  launchApprovedAt: string | null;
  launchReviewNotes: string | null;
  suspendedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export function serializeStore(doc: StoreDocument): SerializedStore {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
    tagline: doc.tagline,
    isPrimary: doc.isPrimary,
    status: doc.status,
    launchStatus: doc.launchStatus,
    ownerUserId: doc.ownerUserId ? doc.ownerUserId.toHexString() : null,
    ownerEmail: doc.ownerEmail,
    ownerName: doc.ownerName,
    planCode: doc.planCode,
    subscriptionStatus: doc.subscriptionStatus,
    branding: doc.branding,
    policies: doc.policies,
    launchSubmittedAt: doc.launchSubmittedAt
      ? doc.launchSubmittedAt.toISOString()
      : null,
    launchApprovedAt: doc.launchApprovedAt
      ? doc.launchApprovedAt.toISOString()
      : null,
    launchReviewNotes: doc.launchReviewNotes ?? null,
    suspendedReason: doc.suspendedReason ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const ONBOARDING_INVITE_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REVOKED",
  "EXPIRED",
] as const;
export type OnboardingInviteStatus = (typeof ONBOARDING_INVITE_STATUSES)[number];

export interface OnboardingInviteDocument {
  _id: ObjectId;
  storeId: ObjectId;
  storeName: string;
  storeSlug: string;
  ownerEmail: string;
  ownerName: string;
  planCode: SaasPlanCode;
  tokenHash: string;
  status: OnboardingInviteStatus;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  invitedById: string;
  invitedByEmail: string;
  emailSent: boolean;
  emailError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedOnboardingInvite {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  ownerEmail: string;
  ownerName: string;
  planCode: SaasPlanCode;
  status: OnboardingInviteStatus;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  invitedByEmail: string;
  emailSent: boolean;
  emailError: string | null;
  createdAt: string;
}

export function serializeOnboardingInvite(
  doc: OnboardingInviteDocument,
): SerializedOnboardingInvite {
  const isExpired =
    doc.status === "PENDING" && doc.expiresAt.getTime() <= Date.now();
  return {
    id: doc._id.toHexString(),
    storeId: doc.storeId.toHexString(),
    storeName: doc.storeName,
    storeSlug: doc.storeSlug,
    ownerEmail: doc.ownerEmail,
    ownerName: doc.ownerName,
    planCode: doc.planCode,
    status: isExpired ? "EXPIRED" : doc.status,
    expiresAt: doc.expiresAt.toISOString(),
    acceptedAt: doc.acceptedAt ? doc.acceptedAt.toISOString() : null,
    revokedAt: doc.revokedAt ? doc.revokedAt.toISOString() : null,
    invitedByEmail: doc.invitedByEmail,
    emailSent: doc.emailSent,
    emailError: doc.emailError,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const AUDIT_ACTIONS = [
  "PRODUCT_CREATED",
  "PRODUCT_UPDATED",
  "PRODUCT_DELETED",
  "CATEGORY_CREATED",
  "CATEGORY_UPDATED",
  "CATEGORY_DELETED",
  "ORDER_STATUS_UPDATED",
  "ORDER_SHIPPING_UPDATED",
  "INVENTORY_ADJUSTED",
  "INVENTORY_BULK_UPDATED",
  "USER_UPDATED",
  "STORE_SETTINGS_UPDATED",
  "ONBOARDING_INVITE_CREATED",
  "ONBOARDING_INVITE_REVOKED",
  "ONBOARDING_COMPLETED",
  "STORE_LAUNCH_SUBMITTED",
  "STORE_LAUNCH_APPROVED",
  "STORE_LAUNCH_CHANGES_REQUESTED",
  "STORE_SUSPENDED",
  "STORE_REACTIVATED",
  "PLAN_ASSIGNED",
  "PLAN_UPDATED",
  "RELIABILITY_RETRY",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditLogDocument {
  _id: ObjectId;
  storeId: ObjectId | null;
  storeName: string | null;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: UserRole | "system";
  action: AuditAction;
  resourceType: string;
  resourceId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: Date;
}

export interface SerializedAuditLog {
  id: string;
  storeId: string | null;
  storeName: string | null;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: UserRole | "system";
  action: AuditAction;
  resourceType: string;
  resourceId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export function serializeAuditLog(doc: AuditLogDocument): SerializedAuditLog {
  return {
    id: doc._id.toHexString(),
    storeId: doc.storeId ? doc.storeId.toHexString() : null,
    storeName: doc.storeName ?? null,
    actorId: doc.actorId,
    actorEmail: doc.actorEmail,
    actorName: doc.actorName,
    actorRole: doc.actorRole,
    action: doc.action,
    resourceType: doc.resourceType,
    resourceId: doc.resourceId ?? null,
    summary: doc.summary,
    metadata: doc.metadata ?? null,
    ipAddress: doc.ipAddress ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const PLATFORM_ERROR_SOURCES = [
  "api",
  "database",
  "email",
  "shipping",
  "notification",
  "webhook",
  "system",
] as const;
export type PlatformErrorSource = (typeof PLATFORM_ERROR_SOURCES)[number];

export const PLATFORM_ERROR_SEVERITIES = ["warn", "error", "critical"] as const;
export type PlatformErrorSeverity = (typeof PLATFORM_ERROR_SEVERITIES)[number];

export const PLATFORM_ERROR_RETRY_STATUSES = [
  "OPEN",
  "RETRIED",
  "RESOLVED",
] as const;
export type PlatformErrorRetryStatus =
  (typeof PLATFORM_ERROR_RETRY_STATUSES)[number];

export interface PlatformErrorDocument {
  _id: ObjectId;
  storeId: ObjectId | null;
  source: PlatformErrorSource;
  severity: PlatformErrorSeverity;
  operation: string;
  errorCode: string | null;
  message: string;
  requestPath: string | null;
  retryable: boolean;
  retryKey: string | null;
  retryPayload: Record<string, unknown> | null;
  retryStatus: PlatformErrorRetryStatus;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
}

export interface SerializedPlatformError {
  id: string;
  storeId: string | null;
  source: PlatformErrorSource;
  severity: PlatformErrorSeverity;
  operation: string;
  errorCode: string | null;
  message: string;
  requestPath: string | null;
  retryable: boolean;
  retryStatus: PlatformErrorRetryStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export function serializePlatformError(
  doc: PlatformErrorDocument,
): SerializedPlatformError {
  return {
    id: doc._id.toHexString(),
    storeId: doc.storeId ? doc.storeId.toHexString() : null,
    source: doc.source,
    severity: doc.severity,
    operation: doc.operation,
    errorCode: doc.errorCode,
    message: doc.message,
    requestPath: doc.requestPath,
    retryable: doc.retryable,
    retryStatus: doc.retryStatus,
    attempts: doc.attempts,
    lastError: doc.lastError,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    resolvedAt: doc.resolvedAt ? doc.resolvedAt.toISOString() : null,
  };
}
