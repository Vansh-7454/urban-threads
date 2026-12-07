import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/types/order";

export interface OrderStatusEmailInput {
  customerName: string;
  orderNumber: string;
  newStatus: OrderStatus;
  totalAmount: number;
  note: string | null;
  orderUrl: string;
}

export function buildOrderStatusEmailTemplate(
  input: OrderStatusEmailInput,
): RenderedEmailTemplate {
  const statusLabel = ORDER_STATUS_LABELS[input.newStatus];
  const safeName = escapeHtml(input.customerName);
  const safeOrderNum = escapeHtml(input.orderNumber);
  const safeStatus = escapeHtml(statusLabel);

  const subject = `Order ${input.orderNumber} is now ${statusLabel} — URBAN THREADS`;

  const noteHtml = input.note
    ? `<p style="margin: 14px 0 0 0; padding: 12px 14px; border-left: 3px solid #76536D; background-color: #FAF2EA; font-size: 13px; color: #302A30;">
        <strong>Update Note:</strong> ${escapeHtml(input.note)}
       </p>`
    : "";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      Your URBAN THREADS order <strong style="font-family: monospace;">${safeOrderNum}</strong> has moved to a new stage:
    </p>
    <div style="padding: 16px; border-radius: 14px; background-color: #F7E7DC; border: 1px solid #D9BDB3; text-align: center;">
      <span style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #76536D; font-weight: 700;">Current Status</span>
      <div style="margin-top: 4px; font-family: Georgia, serif; font-size: 24px; font-weight: 700; color: #4A3048;">
        ${safeStatus}
      </div>
      <div style="margin-top: 4px; font-size: 12px; color: #5C5058;">
        Order Total: ${formatEmailINR(input.totalAmount)}
      </div>
    </div>
    ${noteHtml}`;

  const html = renderBrandEmailLayout({
    preheader: `Order ${input.orderNumber} status update: ${statusLabel}.`,
    eyebrow: "Order Status Update",
    heading: `Order ${input.orderNumber}: ${statusLabel}`,
    bodyHtml,
    ctaLabel: "View Order Timeline",
    ctaUrl: input.orderUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `Your URBAN THREADS order ${input.orderNumber} status has been updated to: ${statusLabel}.`,
    ...(input.note ? [`Note: ${input.note}`] : []),
    `Order Total: ${formatEmailINR(input.totalAmount)}`,
    "",
    `View timeline: ${input.orderUrl}`,
  ].join("\n");

  return { subject, html, text };
}
