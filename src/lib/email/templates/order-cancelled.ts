import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface OrderCancelledEmailInput {
  customerName: string;
  orderNumber: string;
  totalAmount: number;
  cancelledByRole: "customer" | "admin";
  reason: string | null;
  orderUrl: string;
  shopUrl: string;
}

export function buildOrderCancelledEmailTemplate(
  input: OrderCancelledEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const safeOrderNum = escapeHtml(input.orderNumber);

  const subject = `Order Cancelled: ${input.orderNumber} — URBAN THREADS`;

  const actorLine =
    input.cancelledByRole === "customer"
      ? "As requested, your Cash on Delivery order has been cancelled."
      : "Your Cash on Delivery order has been cancelled by our fulfillment team.";

  const reasonHtml = input.reason
    ? `<p style="margin: 12px 0 0 0; font-size: 13px; color: #5C5058;">
         <strong>Cancellation Reason:</strong> ${escapeHtml(input.reason)}
       </p>`
    : "";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">${actorLine}</p>
    <div style="padding: 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #D9BDB3; font-size: 13px; color: #302A30;">
      <strong>Order Number:</strong> <span style="font-family: monospace;">${safeOrderNum}</span><br />
      <strong>Cancelled Value:</strong> ${formatEmailINR(input.totalAmount)} (No COD payment due)
      ${reasonHtml}
    </div>
    <p style="margin: 14px 0 0 0; font-size: 13px; color: #5C5058;">
      Because this was a Cash on Delivery order, no refund action is required. We look forward to dressing you again soon.
    </p>`;

  const html = renderBrandEmailLayout({
    preheader: `Order ${input.orderNumber} has been cancelled.`,
    eyebrow: "Order Cancelled",
    heading: `Order ${input.orderNumber} Cancelled`,
    bodyHtml,
    ctaLabel: "View Order Details",
    ctaUrl: input.orderUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `${actorLine}`,
    `Order Number: ${input.orderNumber}`,
    `Order Amount: ${formatEmailINR(input.totalAmount)} (Cash on Delivery — no payment due)`,
    ...(input.reason ? [`Reason: ${input.reason}`] : []),
    "",
    `View details: ${input.orderUrl}`,
    `Continue shopping: ${input.shopUrl}`,
  ].join("\n");

  return { subject, html, text };
}
