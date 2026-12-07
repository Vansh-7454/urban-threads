import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface OrderDeliveredEmailInput {
  customerName: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  orderUrl: string;
}

export function buildOrderDeliveredEmailTemplate(
  input: OrderDeliveredEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const safeOrderNum = escapeHtml(input.orderNumber);

  const subject = `Delivered: Order ${input.orderNumber} — URBAN THREADS`;

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      Your URBAN THREADS order <strong style="font-family: monospace;">${safeOrderNum}</strong> has been marked as <strong>Delivered</strong>.
    </p>
    <div style="padding: 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #D9BDB3; font-size: 13px; color: #302A30;">
      <strong>Order Number:</strong> <span style="font-family: monospace;">${safeOrderNum}</span><br />
      <strong>Order Amount:</strong> ${formatEmailINR(input.totalAmount)} (${escapeHtml(input.paymentMethod)})<br />
      <strong>Need assistance?</strong> Reply or visit your order page if anything feels less than extraordinary.
    </div>
    <p style="margin: 14px 0 0 0;">
      We hope you love your new garments. When you have a moment, we would be grateful for your honest review on the product page.
    </p>`;

  const html = renderBrandEmailLayout({
    preheader: `Order ${input.orderNumber} has been delivered.`,
    eyebrow: "Delivery Confirmation",
    heading: `Order ${input.orderNumber} Delivered`,
    bodyHtml,
    ctaLabel: "View Order Summary",
    ctaUrl: input.orderUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `Your URBAN THREADS order ${input.orderNumber} (${formatEmailINR(input.totalAmount)}) has been delivered.`,
    "",
    `View your order summary: ${input.orderUrl}`,
  ].join("\n");

  return { subject, html, text };
}
