import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { StoreOnboardingWizard } from "@/components/saas/store-onboarding-wizard";
import { BrandLogo } from "@/components/ui/brand-logo";
import { buttonClasses } from "@/components/ui/button";
import { getOnboardingInviteDetails } from "@/lib/services/onboarding";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Store Onboarding · URBAN THREADS SaaS",
  description: "Complete initial store setup, branding, policies, and admin access.",
  robots: { index: false, follow: false },
};

interface OnboardingPageProps {
  params: Promise<{ token: string }>;
}

export default async function OnboardingPage({ params }: OnboardingPageProps) {
  const { token } = await params;

  let errorMessage: string | null = null;
  let details: Awaited<ReturnType<typeof getOnboardingInviteDetails>> | null = null;

  try {
    details = await getOnboardingInviteDetails(token);
  } catch (err) {
    errorMessage =
      err instanceof Error
        ? err.message
        : "This onboarding link is invalid or expired.";
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#242424]">
      <header className="border-b border-[#DCEEF9] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandLogo theme="dark" />
          </Link>
          <Link
            href="/admin/login"
            className="text-xs font-semibold text-plum hover:text-aubergine"
          >
            Already onboarded? Admin Sign In →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        {details ? (
          <StoreOnboardingWizard
            token={token}
            invite={details.invite}
            store={details.store}
            readiness={details.readiness}
          />
        ) : (
          <div className="mx-auto max-w-lg rounded-3xl border border-blush/65 bg-ivory p-8 text-center shadow-xs">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
            <h1 className="mt-4 font-serif text-2xl font-semibold text-aubergine">
              Onboarding Link Unavailable
            </h1>
            <p className="mt-2 text-sm text-charcoal/75">{errorMessage}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/admin/login"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Go to Admin Sign In
              </Link>
              <Link
                href="/"
                className={buttonClasses({ variant: "outline", size: "sm" })}
              >
                Return Home
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
