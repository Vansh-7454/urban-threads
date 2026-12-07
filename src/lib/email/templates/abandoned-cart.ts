import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface AbandonedCartEmailItem {
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface AbandonedCartEmailInput {
  customerName: string;
  items: AbandonedCartEmailItem[];
  subtotal: number;
  cartUrl: string;
  preferencesUrl: string;
}

export function buildAbandonedCartEmailTemplate(
  input: AbandonedCartEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const subject = "Pieces waiting in your URBAN THREADS bag";

  const rowsHtml = input.items
    .slice(0, 6)
    .map(
      (item) => `
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #EFE2D8; font-size: 13px; color: #302A30;">
          <strong>${escapeHtml(item.name)}</strong><br/>
          <span style="font-size: 12px; color: #5C5058;">Size ${escapeHtml(item.size)} · ${escapeHtml(item.color)} · Qty ${item.quantity}</span>
        </td>
        <td style="padding: 10px 0; border-bottom: 1px solid #EFE2D8; text-align: right; font-size: 13px; color: #4A3048; font-weight: 600;">
          ${formatEmailINR(item.unitPrice * item.quantity)}
        </td>
      </tr>`,
    )
    .join("");

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 16px 0;">
      You left selected pieces from our studio curation in your shopping bag. We kept your selection ready while stock remains available.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; margin-bottom: 16px;">
      ${rowsHtml}
      <tr>
        <td style="padding: 12px 0 0 0; font-size: 13px; color: #5C5058;">Bag Subtotal</td>
        <td style="padding: 12px 0 0 0; text-align: right; font-size: 15px; font-weight: 700; color: #4A3048;">
          ${formatEmailINR(input.subtotal)}
        </td>
      </tr>
    </table>
    <p style="margin: 0; font-size: 12px; color: #5C5058;">
      You received this reminder because promotional &amp; bag reminder communications are enabled in your account. Manage preferences anytime at <a href="${escapeHtml(input.preferencesUrl)}" style="color: #76536D;">Notification Preferences</a>.
    </p>`;

  const html = renderBrandEmailLayout({
    preheader: "Your curated URBAN THREADS bag is waiting for you.",
    eyebrow: "Your Curated Bag",
    heading: "Still thinking it over?",
    bodyHtml,
    ctaLabel: "Return to Your Bag",
    ctaUrl: input.cartUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    "You left pieces waiting in your URBAN THREADS shopping bag:",
    ...input.items
      .slice(0, 6)
      .map(
        (i) =>
          `- ${i.name} (${i.size} / ${i.color}) x${i.quantity}: ${formatEmailINR(i.unitPrice * i.quantity)}`,
      ),
    "",
    `Bag Subtotal: ${formatEmailINR(input.subtotal)}`,
    `Return to bag: ${input.cartUrl}`,
    `Unsubscribe or manage communication preferences: ${input.preferencesUrl}`,
  ].join("\n");

  return { subject, html, text };
}
