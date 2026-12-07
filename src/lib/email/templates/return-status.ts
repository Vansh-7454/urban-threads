import {
  escapeHtml,
  formatEmailINR,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";
import {
  REFUND_STATUS_LABELS,
  RETURN_STATUS_LABELS,
  type ReturnRefundStatus,
  type ReturnRequestType,
  type ReturnStatus,
} from "@/types/phase11";

export interface ReturnStatusEmailInput {
  customerName: string;
  returnNumber: string;
  orderNumber: string;
  requestType: ReturnRequestType;
  status: ReturnStatus;
  refundStatus: ReturnRefundStatus;
  refundAmount: number;
  adminNote: string | null;
  returnsUrl: string;
}

export function buildReturnStatusEmailTemplate(
  input: ReturnStatusEmailInput,
): RenderedEmailTemplate {
  const statusLabel = RETURN_STATUS_LABELS[input.status];
  const refundLabel = REFUND_STATUS_LABELS[input.refundStatus];
  const typeLabel =
    input.requestType === "REPLACEMENT" ? "Replacement Request" : "Return Request";

  const subject = `${typeLabel} ${input.returnNumber}: ${statusLabel} — URBAN THREADS`;

  const noteHtml = input.adminNote
    ? `<p style="margin: 14px 0 0 0; padding: 12px 14px; border-left: 3px solid #76536D; background-color: #FAF2EA; font-size: 13px; color: #302A30;">
        <strong>Studio Review Note:</strong> ${escapeHtml(input.adminNote)}
       </p>`
    : "";

  const refundLine =
    input.refundAmount > 0 && input.requestType === "RETURN"
      ? `<div style="margin-top: 6px; font-size: 12px; color: #5C5058;">
          Refund Status: <strong>${escapeHtml(refundLabel)}</strong> (${formatEmailINR(input.refundAmount)})
         </div>`
      : "";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${escapeHtml(input.customerName)},</p>
    <p style="margin: 0 0 14px 0;">
      Here is the latest update on your ${typeLabel.toLowerCase()} <strong style="font-family: monospace;">${escapeHtml(input.returnNumber)}</strong> for order <strong style="font-family: monospace;">${escapeHtml(input.orderNumber)}</strong>:
    </p>
    <div style="padding: 16px; border-radius: 14px; background-color: #F7E7DC; border: 1px solid #D9BDB3; text-align: center;">
      <span style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #76536D; font-weight: 700;">${escapeHtml(typeLabel)}</span>
      <div style="margin-top: 4px; font-family: Georgia, serif; font-size: 22px; font-weight: 700; color: #4A3048;">
        ${escapeHtml(statusLabel)}
      </div>
      ${refundLine}
    </div>
    ${noteHtml}`;

  const html = renderBrandEmailLayout({
    preheader: `${input.returnNumber} status: ${statusLabel}.`,
    eyebrow: "Returns & Care",
    heading: `${input.returnNumber}: ${statusLabel}`,
    bodyHtml,
    ctaLabel: "View Return Details",
    ctaUrl: input.returnsUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `${typeLabel} ${input.returnNumber} (Order ${input.orderNumber}) is now: ${statusLabel}.`,
    ...(input.refundAmount > 0 && input.requestType === "RETURN"
      ? [`Refund status: ${refundLabel} (${formatEmailINR(input.refundAmount)})`]
      : []),
    ...(input.adminNote ? [`Studio note: ${input.adminNote}`] : []),
    "",
    `View details: ${input.returnsUrl}`,
  ].join("\n");

  return { subject, html, text };
}
