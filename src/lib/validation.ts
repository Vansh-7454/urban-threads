import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid resource identifier");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must not exceed 72 characters");

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number");

export const indianPincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Please enter a valid 6-digit Indian PIN code");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

/**
 * Formats Zod validation issues into a field-keyed error dictionary suitable
 * for consistent API error responses.
 */
export function formatZodErrors(
  error: z.ZodError,
): Record<string, string[]> {
  const formatted: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const path = issue.path.length > 0 ? issue.path.join(".") : "_root";
    const list = formatted[path] ?? [];
    list.push(issue.message);
    formatted[path] = list;
  }

  return formatted;
}

/**
 * Recursively strips keys that could trigger MongoDB operator injection
 * (keys starting with `$` or containing `.`).
 */
export function sanitizeNoSqlPayload<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeNoSqlPayload(item)) as T;
  }

  if (input !== null && typeof input === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith("$") || key.includes(".")) {
        continue;
      }
      sanitized[key] = sanitizeNoSqlPayload(value);
    }
    return sanitized as T;
  }

  return input;
}
