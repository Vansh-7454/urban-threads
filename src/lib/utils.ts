import { SITE_CONFIG } from "@/config/site";

/**
 * Joins conditional class names cleanly without extra dependencies.
 */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Formats an amount in Indian Rupees (INR) using Indian numbering conventions.
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat(SITE_CONFIG.locale, {
    style: "currency",
    currency: SITE_CONFIG.currency.code,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Converts a display string into a URL-safe slug.
 */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
