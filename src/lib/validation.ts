import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid resource identifier");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long")
  .email("Please enter a valid email address")
  .regex(
    /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/,
    "Please enter a valid email address with a domain (e.g. name@example.com)",
  );

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must not exceed 72 characters");

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Mobile number must contain only numeric digits (0–9)")
  .length(10, "Mobile number must be exactly 10 digits")
  .regex(
    /^[6-9]\d{9}$/,
    "Indian mobile number must start with 6, 7, 8, or 9",
  )
  .refine(
    (value) => !/^(\d)\1{9}$/.test(value),
    "Please enter a valid mobile number (all repeated digits are not allowed)",
  );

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
