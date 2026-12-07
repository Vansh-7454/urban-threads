import {
  escapeHtml,
  renderBrandEmailLayout,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";

export interface WelcomeEmailInput {
  customerName: string;
  shopUrl: string;
  accountUrl: string;
  preferencesUrl: string;
}

export function buildWelcomeEmailTemplate(
  input: WelcomeEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);

  const subject = "Welcome to URBAN THREADS — Style Beyond Ordinary";

  const bodyHtml = `
    <p style="margin: 0 0 14px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      Thank you for joining <strong>URBAN THREADS</strong>. Your showroom account is now active — crafted to make browsing silhouettes, saving wardrobe pieces, and tracking Cash on Delivery orders effortless.
    </p>
    <div style="margin: 20px 0; padding: 16px; border-radius: 16px; background-color: #FAF2EA; border: 1px solid #E4CFC4; font-size: 13px; color: #4A3048;">
      <strong>Inside your URBAN THREADS account:</strong>
      <ul style="margin: 8px 0 0 18px; padding: 0; line-height: 1.7; color: #302A30;">
        <li>Real-time order confirmations and dispatch tracking</li>
        <li>Saved delivery addresses across India</li>
        <li>Persistent bag &amp; wishlist synced across devices</li>
        <li>Full control over optional promotional communications</li>
      </ul>
    </div>
    <p style="margin: 0; font-size: 13px; color: #5C5058;">
      You can manage your communication preferences anytime in your <a href="${escapeHtml(input.preferencesUrl)}" style="color: #76536D; font-weight: 600;">Notification Settings</a>.
    </p>`;

  const html = renderBrandEmailLayout({
    preheader: "Welcome to URBAN THREADS. Explore contemporary Indian fashion.",
    eyebrow: "Welcome to the Showroom",
    heading: `Style Beyond Ordinary, ${input.customerName}`,
    bodyHtml,
    ctaLabel: "Explore the Collection",
    ctaUrl: input.shopUrl,
    footerNote:
      "You are receiving this transactional welcome email because you created an account on URBAN THREADS.",
  });

  const text = [
    `Welcome to URBAN THREADS, ${input.customerName}!`,
    "",
    "Thank you for creating your account with URBAN THREADS — Style Beyond Ordinary.",
    "",
    `Explore our collection: ${input.shopUrl}`,
    `View your account: ${input.accountUrl}`,
    `Manage notification preferences: ${input.preferencesUrl}`,
  ].join("\n");

  return { subject, html, text };
}
