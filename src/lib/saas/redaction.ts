const SENSITIVE_KEY_PATTERN =
  /(password|pass|hash|token|secret|apikey|api_key|authorization|cookie|session|otp|cvv|cardnumber|card_number|pan|upi)/i;

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /re_[a-zA-Z0-9_-]{8,}/g,
  /Bearer\s+[a-zA-Z0-9._-]+/gi,
  /mongodb(\+srv)?:\/\/[^@\s]+@/gi,
  /token=[a-zA-Z0-9._-]+/gi,
];

export function redactSensitiveString(value: string): string {
  let out = value;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out.slice(0, 500);
}

/**
 * Recursively redacts sensitive fields before writing audit logs or platform
 * error records so credentials, session tokens, or payment secrets never persist.
 */
export function sanitizeAuditMetadata(
  input: unknown,
  depth = 0,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  if (depth > 3) {
    return { truncated: true };
  }

  const out: Record<string, unknown> = {};
  for (const [key, rawVal] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = "[REDACTED]";
      continue;
    }

    if (
      rawVal === null ||
      typeof rawVal === "boolean" ||
      typeof rawVal === "number"
    ) {
      out[key] = rawVal;
    } else if (typeof rawVal === "string") {
      out[key] = redactSensitiveString(rawVal);
    } else if (rawVal instanceof Date) {
      out[key] = rawVal.toISOString();
    } else if (Array.isArray(rawVal)) {
      out[key] = rawVal.slice(0, 20).map((item) => {
        if (typeof item === "string") return redactSensitiveString(item);
        if (typeof item === "object" && item !== null) {
          return sanitizeAuditMetadata(item, depth + 1) ?? "[OBJECT]";
        }
        return item;
      });
    } else if (typeof rawVal === "object") {
      out[key] = sanitizeAuditMetadata(rawVal, depth + 1);
    }
  }

  return out;
}
