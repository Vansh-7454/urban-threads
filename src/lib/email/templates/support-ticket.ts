import {
  escapeHtml,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";
import type { SupportTicketStatus } from "@/types/phase11";

export interface SupportTicketEmailInput {
  customerName: string;
  ticketNumber: string;
  category: string;
  subject: string;
  status: SupportTicketStatus;
  orderNumber: string | null;
  customerMessage: string;
  adminReply: string | null;
  isReplyUpdate: boolean;
  supportUrl: string;
}

export function buildSupportTicketEmailTemplate(
  input: SupportTicketEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const safeTicket = escapeHtml(input.ticketNumber);
  const safeSubject = escapeHtml(input.subject);

  const subject = input.isReplyUpdate
    ? `Response on Support Ticket ${input.ticketNumber}: ${input.subject} — URBAN THREADS`
    : `Support Inquiry Received (${input.ticketNumber}) — URBAN THREADS`;

  const replyBlock = input.adminReply
    ? `<div style="margin: 14px 0 0 0; padding: 14px; border-left: 3px solid #76536D; background-color: #FAF2EA; font-size: 13px; color: #302A30;">
        <strong style="color: #4A3048;">Studio Client Care Response:</strong><br/>
        <div style="margin-top: 6px; white-space: pre-line;">${escapeHtml(input.adminReply)}</div>
       </div>`
    : "";

  const orderLine = input.orderNumber
    ? ` · Order <strong style="font-family: monospace;">${escapeHtml(input.orderNumber)}</strong>`
    : "";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      ${
        input.isReplyUpdate
          ? `Our Client Care team has updated your support inquiry <strong style="font-family: monospace;">${safeTicket}</strong>.`
          : `Thank you for reaching out. We have logged your support inquiry <strong style="font-family: monospace;">${safeTicket}</strong> and our studio team will review it shortly.`
      }
    </p>
    <div style="padding: 14px; border-radius: 14px; background-color: #F7E7DC; border: 1px solid #D9BDB3; font-size: 13px; color: #302A30;">
      <div><strong>Subject:</strong> ${safeSubject}</div>
      <div style="margin-top: 4px; color: #5C5058;">
        Category: ${escapeHtml(input.category)} · Status: <strong>${escapeHtml(input.status)}</strong>${orderLine}
      </div>
    </div>
    ${replyBlock}
    <p style="margin: 14px 0 0 0; font-size: 12px; color: #5C5058;">
      Original message: &ldquo;${escapeHtml(input.customerMessage)}&rdquo;
    </p>`;

  const html = renderBrandEmailLayout({
    preheader: input.isReplyUpdate
      ? `Studio update on ticket ${input.ticketNumber}`
      : `Ticket ${input.ticketNumber} received by Urban Threads`,
    eyebrow: "Client Care",
    heading: input.isReplyUpdate
      ? `Update on Ticket ${input.ticketNumber}`
      : `Ticket ${input.ticketNumber} Logged`,
    bodyHtml,
    ctaLabel: "View Support Center",
    ctaUrl: input.supportUrl,
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    input.isReplyUpdate
      ? `Your support ticket ${input.ticketNumber} (${input.subject}) has a status update: ${input.status}.`
      : `We received your support ticket ${input.ticketNumber} (${input.subject}). Status: ${input.status}.`,
    ...(input.adminReply ? ["", `Studio Response: ${input.adminReply}`] : []),
    "",
    `View Support Center: ${input.supportUrl}`,
  ].join("\n");

  return { subject, html, text };
}
