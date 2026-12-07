import "server-only";
import { z } from "zod";
import { DEFAULT_DB_NAME } from "@/config/database";

const mongoEnvSchema = z.object({
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default(DEFAULT_DB_NAME),
});

const authEnvSchema = z.object({
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters"),
});

export function getMongoEnv() {
  return mongoEnvSchema.parse({
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB: process.env.MONGODB_DB || DEFAULT_DB_NAME,
  });
}

export function getAuthEnv() {
  return authEnvSchema.parse({
    SESSION_SECRET: process.env.SESSION_SECRET,
  });
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

export function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export interface EmailEnvConfig {
  provider: "resend";
  apiKey: string;
  from: string;
  replyTo: string | null;
  adminAlertEmail: string | null;
}

export function isEmailProviderConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim(),
  );
}

export function getEmailEnv(): EmailEnvConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) return null;

  return {
    provider: "resend",
    apiKey,
    from,
    replyTo: process.env.EMAIL_REPLY_TO?.trim() || null,
    adminAlertEmail: process.env.ADMIN_ALERT_EMAIL?.trim() || null,
  };
}

export function getConfiguredAdminAlertEmail(): string | null {
  return process.env.ADMIN_ALERT_EMAIL?.trim() || null;
}

export interface ShiprocketEnvConfig {
  provider: "shiprocket";
  email: string;
  password: string;
  pickupLocation: string;
}

export function isShiprocketConfigured(): boolean {
  return Boolean(
    process.env.SHIPROCKET_EMAIL?.trim() &&
      process.env.SHIPROCKET_PASSWORD?.trim(),
  );
}

export function getShiprocketEnv(): ShiprocketEnvConfig | null {
  const email = process.env.SHIPROCKET_EMAIL?.trim();
  const password = process.env.SHIPROCKET_PASSWORD?.trim();
  if (!email || !password) return null;

  return {
    provider: "shiprocket",
    email,
    password,
    pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || "Primary",
  };
}

export function getShiprocketWebhookSecret(): string | null {
  return process.env.SHIPROCKET_WEBHOOK_SECRET?.trim() || null;
}
