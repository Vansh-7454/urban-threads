import {
  escapeHtml,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface PasswordResetEmailInput {
  customerName: string;
  resetUrl: string;
  expiresMinutes: number;
}

export function buildPasswordResetEmailTemplate(
  input: PasswordResetEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const subject = "Reset Your Password — URBAN THREADS";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      We received a request to reset the password for your <strong>URBAN THREADS</strong> account. Use the button below to choose a new password.
    </p>
    <div style="padding: 14px 16px; border-radius: 14px; background-color: #FAF2EA; border: 1px solid #D9BDB3; font-size: 13px; color: #302A30;">
      <strong>Security Notice:</strong> This single-use link expires in <strong>${input.expiresMinutes} minutes</strong>. If you did not request a password reset, you can safely ignore this email — your password has not been changed.
    </div>`;

  const html = renderBrandEmailLayout({
    preheader: `Reset your URBAN THREADS password within ${input.expiresMinutes} minutes.`,
    eyebrow: "Account Security",
    heading: "Password Reset Request",
    bodyHtml,
    ctaLabel: "Reset Password",
    ctaUrl: input.resetUrl,
    footerNote:
      "For your protection, never share password reset links with anyone.",
  });

  const text = [
    `Namaste ${input.customerName},`,
    "",
    "We received a request to reset your URBAN THREADS account password.",
    `Use this link within ${input.expiresMinutes} minutes to set a new password:`,
    input.resetUrl,
    "",
    "If you did not request this, you can safely ignore this email.",
  ].join("\n");

  return { subject, html, text };
}
