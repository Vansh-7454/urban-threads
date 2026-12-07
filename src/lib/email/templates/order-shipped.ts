import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  sanitizeEmailHref,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface OrderShippedEmailInput {
  customerName: string;
  orderNumber: string;
  totalAmount: number;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDeliveryDate: string | null;
  orderUrl: string;
}

export function buildOrderShippedEmailTemplate(
  input: OrderShippedEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const safeOrderNum = escapeHtml(input.orderNumber);
  const safeTrackUrl = input.trackingUrl
    ? sanitizeEmailHref(input.trackingUrl, input.orderUrl)
    : null;

  const subject = `Dispatched: Order ${input.orderNumber} is on its way — URBAN THREADS`;

  const etaFormatted = input.estimatedDeliveryDate
    ? new Date(input.estimatedDeliveryDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const trackingRows = [
    input.courierName
      ? `<tr><td style="padding: 4px 0; color: #5C5058;">Courier Partner</td><td align="right" style="padding: 4px 0; font-weight: 600; color: #4A3048;">${escapeHtml(input.courierName)}</td></tr>`
      : "",
    input.trackingNumber
      ? `<tr><td style="padding: 4px 0; color: #5C5058;">Tracking Number</td><td align="right" style="padding: 4px 0; font-family: monospace; font-weight: 700; color: #4A3048;">${escapeHtml(input.trackingNumber)}</td></tr>`
      : "",
    etaFormatted
      ? `<tr><td style="padding: 4px 0; color: #5C5058;">Estimated Delivery</td><td align="right" style="padding: 4px 0; font-weight: 600; color: #4A3048;">${escapeHtml(etaFormatted)}</td></tr>`
      : "",
    `<tr><td style="padding: 4px 0; color: #5C5058;">COD Payable</td><td align="right" style="padding: 4px 0; font-weight: 600; color: #4A3048;">${formatEmailINR(input.totalAmount)}</td></tr>`,
  ]
    .filter(Boolean)
    .join("");

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      Exciting news — your URBAN THREADS order <strong style="font-family: monospace;">${safeOrderNum}</strong> has been carefully packed and dispatched from our studio.
    </p>
    <div style="padding: 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #D9BDB3;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
        ${trackingRows}
      </table>
      ${
        safeTrackUrl
          ? `<p style="margin: 12px 0 0 0; font-size: 13px;">
               <a href="${escapeHtml(safeTrackUrl)}" target="_blank" rel="noopener noreferrer" style="color: #76536D; font-weight: 600;">
                 Open Courier Tracking Page →
               </a>
             </p>`
          : ""
      }
    </div>`;

  const html = renderBrandEmailLayout({
    preheader: `Your order ${input.orderNumber} has shipped.`,
    eyebrow: "Shipment Dispatched",
    heading: `Your Order ${input.orderNumber} Has Shipped`,
    bodyHtml,
    ctaLabel: safeTrackUrl ? "Track Shipment" : "View Order Details",
    ctaUrl: safeTrackUrl ?? input.orderUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `Your URBAN THREADS order ${input.orderNumber} has shipped!`,
    ...(input.courierName ? [`Courier: ${input.courierName}`] : []),
    ...(input.trackingNumber ? [`Tracking Number: ${input.trackingNumber}`] : []),
    ...(etaFormatted ? [`Estimated Delivery: ${etaFormatted}`] : []),
    `Order Total: ${formatEmailINR(input.totalAmount)}`,
    "",
    `Track order: ${safeTrackUrl ?? input.orderUrl}`,
  ].join("\n");

  return { subject, html, text };
}
