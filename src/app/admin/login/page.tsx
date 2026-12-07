import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { BrandLogo } from "@/components/ui/brand-logo";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Sign In",
  description: "URBAN THREADS Studio Administration sign-in portal.",
  robots: {
    index: false,
    follow: false,
  },
};

interface AdminLoginPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const params = await searchParams;
  const rawNext = sanitizeRedirectPath(params.next, "/admin");
  const nextPath =
    (rawNext.startsWith("/admin") || rawNext.startsWith("/platform")) &&
    rawNext !== "/admin/login"
      ? rawNext
      : "/admin";

  const currentUser = await getCurrentUser();
  if (currentUser?.role === "super_admin") {
    redirect(nextPath.startsWith("/platform") ? nextPath : "/platform");
  }
  if (currentUser?.role === "admin") {
    redirect(nextPath);
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-[#E8F5FC] via-white to-[#FFF5C7]/60 px-4 py-8 text-[#242424] sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <BrandLogo theme="dark" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Storefront</span>
        </Link>
      </header>

      <main className="mx-auto my-10 w-full max-w-md">
        <AdminLoginForm
          nextPath={nextPath}
          nonAdminSignedInEmail={currentUser ? currentUser.email : null}
        />
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-center gap-2 text-xs text-charcoal/60">
        <ShieldCheck className="h-3.5 w-3.5 text-plum" />
        <span>
          URBAN THREADS Studio Administration · Role-verified session access
        </span>
      </footer>
    </div>
  );
}
