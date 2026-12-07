import { escapeHtml, renderBrandEmailLayout } from "@/lib/email/templates/layout";

export function buildStoreOnboardingEmailTemplate(params: {
  storeName: string;
  ownerName: string;
  planCode: string;
  onboardingUrl: string;
  expiresAtLabel: string;
}) {
  const bodyHtml = `
    <p style="margin:0 0 12px;color:#523e4a;font-size:15px;">
      Hello ${escapeHtml(params.ownerName)},
    </p>
    <p style="margin:0 0 16px;color:#302a30;font-size:15px;line-height:1.6;">
      You have been invited to launch <strong>${escapeHtml(params.storeName)}</strong> on the
      URBAN THREADS SaaS Commerce Platform (${escapeHtml(params.planCode)} plan).
    </p>
    <p style="margin:0 0 18px;color:#302a30;font-size:14px;line-height:1.6;">
      Use the private onboarding link below to create your administrator login, configure
      branding, contact details, shipping defaults, and store policies.
    </p>
    <p style="margin:0;color:#6f5f67;font-size:12px;">
      This secure link expires on ${escapeHtml(params.expiresAtLabel)} and can only be used once.
    </p>
  `;

  return {
    subject: `You're invited to launch ${params.storeName} on URBAN THREADS`,
    html: renderBrandEmailLayout({
      preheader: `Complete store setup for ${params.storeName}`,
      eyebrow: "STORE ONBOARDING INVITATION",
      heading: `Welcome to ${params.storeName}`,
      bodyHtml,
      ctaLabel: "Start Store Onboarding",
      ctaUrl: params.onboardingUrl,
    }),
    text: `Hello ${params.ownerName}, you have been invited to set up ${params.storeName} (${params.planCode}). Open ${params.onboardingUrl} before ${params.expiresAtLabel}.`,
  };
}
