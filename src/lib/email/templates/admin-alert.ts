import {
  escapeHtml,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface AdminAlertEmailInput {
  alertCategory: string;
  title: string;
  message: string;
  details: Array<{ label: string; value: string }>;
  actionLabel: string;
  actionUrl: string;
}

export function buildAdminAlertEmailTemplate(
  input: AdminAlertEmailInput,
): RenderedEmailTemplate {
  const safeTitle = escapeHtml(input.title);
  const safeMsg = escapeHtml(input.message);

  const subject = `[URBAN THREADS Admin] ${input.title}`;

  const detailRows = input.details
    .map(
      (row) => `
      <tr>
        <td style="padding: 6px 0; color: #5C5058; border-bottom: 1px solid #EDE0D7;">${escapeHtml(row.label)}</td>
        <td align="right" style="padding: 6px 0; font-weight: 600; color: #4A3048; border-bottom: 1px solid #EDE0D7;">${escapeHtml(row.value)}</td>
      </tr>`,
    )
    .join("");

  const bodyHtml = `
    <p style="margin: 0 0 14px 0;">${safeMsg}</p>
    ${
      detailRows
        ? `<div style="padding: 14px 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #D9BDB3;">
             <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
               ${detailRows}
             </table>
           </div>`
        : ""
    }`;

  const html = renderBrandEmailLayout({
    preheader: input.message,
    eyebrow: `Studio Alert · ${input.alertCategory}`,
    heading: safeTitle,
    bodyHtml,
    ctaLabel: input.actionLabel,
    ctaUrl: input.actionUrl,
    footerNote:
      "Sent to the configured URBAN THREADS Store Administrator alert inbox.",
  });

  const text = [
    `[URBAN THREADS Admin Alert — ${input.alertCategory}]`,
    input.title,
    "",
    input.message,
    "",
    ...input.details.map((d) => `${d.label}: ${d.value}`),
    "",
    `${input.actionLabel}: ${input.actionUrl}`,
  ].join("\n");

  return { subject, html, text };
}
