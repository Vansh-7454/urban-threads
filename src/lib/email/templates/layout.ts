import type { OrderAddressSnapshot, SerializedOrderItem } from "@/types/order";

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatEmailINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function sanitizeEmailHref(url: string, fallback: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return fallback;
}

interface BrandEmailLayoutOptions {
  preheader: string;
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

/**
 * Renders the shared soft-luxury URBAN THREADS email layout:
 * - Warm Peach (`#F7E7DC`) outer canvas
 * - Soft Ivory (`#FFF8EF`) card surface with Blush (`#D9BDB3`) border
 * - Aubergine (`#4A3048`) & Plum (`#76536D`) typography & CTA buttons
 */
export function renderBrandEmailLayout(
  options: BrandEmailLayoutOptions,
): string {
  const preheader = escapeHtml(options.preheader);
  const eyebrow = escapeHtml(options.eyebrow);
  const heading = escapeHtml(options.heading);
  const footerNote = escapeHtml(
    options.footerNote ??
      "You are receiving this email as an essential update from URBAN THREADS · Style Beyond Ordinary.",
  );

  const ctaSection =
    options.ctaLabel && options.ctaUrl
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 28px 0 8px 0;">
        <tr>
          <td align="center" bgcolor="#76536D" style="border-radius: 999px; background: linear-gradient(135deg, #76536D 0%, #4A3048 100%);">
            <a href="${escapeHtml(options.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 28px; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 13px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #FFF8EF; text-decoration: none; border-radius: 999px;">
              ${escapeHtml(options.ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${heading} — URBAN THREADS</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F7E7DC; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #302A30; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    ${preheader}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F7E7DC" style="background-color: #F7E7DC; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 600px; background-color: #FFF8EF; border: 1px solid #D9BDB3; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 30px rgba(74, 48, 72, 0.08);">
          <!-- Brand Header -->
          <tr>
            <td style="padding: 28px 32px 22px 32px; background-color: #4A3048; text-align: center;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
                <tr>
                  <td align="center" valign="middle" style="width: 38px; height: 38px; border-radius: 50%; border: 1.5px solid #D9BDB3; background-color: #76536D; font-family: Georgia, 'Cormorant Garamond', serif; font-size: 16px; font-weight: 700; letter-spacing: 0.06em; color: #FFF8EF;">
                    UT
                  </td>
                  <td style="padding-left: 12px; text-align: left;">
                    <div style="font-family: Georgia, 'Cormorant Garamond', serif; font-size: 20px; font-weight: 700; letter-spacing: 0.14em; color: #FFF8EF;">
                      URBAN THREADS
                    </div>
                    <div style="font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: #EED5C7; margin-top: 2px;">
                      Style Beyond Ordinary
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Card -->
          <tr>
            <td style="padding: 32px 32px 24px 32px;">
              <div style="display: inline-block; padding: 4px 12px; border-radius: 999px; background-color: #F7E7DC; color: #76536D; font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase;">
                ${eyebrow}
              </div>

              <h1 style="margin: 14px 0 18px 0; font-family: Georgia, 'Cormorant Garamond', serif; font-size: 30px; line-height: 1.2; font-weight: 600; color: #4A3048;">
                ${heading}
              </h1>

              <div style="font-size: 15px; line-height: 1.65; color: #302A30;">
                ${options.bodyHtml}
              </div>

              ${ctaSection}
            </td>
          </tr>

          <!-- Brand Footer -->
          <tr>
            <td style="padding: 20px 32px 26px 32px; border-top: 1px solid #EBDAD1; background-color: #FAF2EA; text-align: center;">
              <p style="margin: 0; font-size: 12px; line-height: 1.6; color: #5C5058;">
                ${footerNote}
              </p>
              <p style="margin: 10px 0 0 0; font-size: 11px; color: #7A6C75;">
                URBAN THREADS · Kala Ghoda Design Precinct, Mumbai · India
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderOrderItemsTableHtml(
  items: ReadonlyArray<
    Pick<
      SerializedOrderItem,
      | "productName"
      | "selectedSize"
      | "selectedColor"
      | "quantity"
      | "itemSubtotal"
    >
  >,
): string {
  const rows = items
    .map(
      (item) => `
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #EDE0D7; font-size: 14px; color: #302A30;">
          <strong style="color: #4A3048;">${escapeHtml(item.productName)}</strong><br />
          <span style="font-size: 12px; color: #6B5F66;">
            Size ${escapeHtml(item.selectedSize)} · ${escapeHtml(item.selectedColor)} · Qty ${item.quantity}
          </span>
        </td>
        <td align="right" style="padding: 10px 0; border-bottom: 1px solid #EDE0D7; font-size: 14px; font-weight: 600; color: #4A3048; white-space: nowrap;">
          ${formatEmailINR(item.itemSubtotal)}
        </td>
      </tr>`,
    )
    .join("");

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 18px 0; border-top: 1px solid #D9BDB3;">
    ${rows}
  </table>`;
}

export function renderAddressCardHtml(address: OrderAddressSnapshot): string {
  const landmarkLine = address.landmark
    ? `<br />Landmark: ${escapeHtml(address.landmark)}`
    : "";

  return `
  <div style="margin-top: 16px; padding: 14px 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #E4CFC4; font-size: 13px; line-height: 1.55; color: #302A30;">
    <strong style="color: #4A3048; text-transform: uppercase; font-size: 11px; letter-spacing: 0.1em;">
      Delivery Address (${escapeHtml(address.addressType)})
    </strong><br />
    <strong>${escapeHtml(address.fullName)}</strong><br />
    ${escapeHtml(address.houseNumberOrBuilding)}, ${escapeHtml(address.locality)}${landmarkLine}<br />
    ${escapeHtml(address.city)}, ${escapeHtml(address.state)} – ${escapeHtml(address.pincode)}<br />
    Phone: +91 ${escapeHtml(address.phoneNumber)}
  </div>`;
}
