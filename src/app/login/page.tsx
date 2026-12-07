import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { LoginForm } from "@/components/account/login-form";
import { BrandLogo } from "@/components/ui/brand-logo";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Urban Threads showroom account.",
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    reset?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next, "/account");

  const currentUser = await getCurrentUser();
  if (currentUser) {
    if (currentUser.role === "super_admin") redirect("/platform");
    if (currentUser.role === "admin") redirect("/admin");
    const safeCustomerNext =
      nextPath.startsWith("/admin") || nextPath.startsWith("/platform")
        ? "/account"
        : nextPath;
    redirect(safeCustomerNext);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        <div className="relative hidden overflow-hidden rounded-3xl border-2 border-[#DCEEF9] bg-[#2399DC] lg:col-span-6 lg:flex lg:min-h-[600px] lg:flex-col lg:justify-between lg:p-10">
          <Image
            src="/images/redesign/season-everyday-essentials.jpg"
            alt="Urban Threads Indian fashion model in striped sky blue linen shirt"
            fill
            unoptimized
            sizes="540px"
            className="object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1677BB]/90 via-[#1677BB]/35 to-transparent" />
          <div className="relative z-10">
            <BrandLogo variant="monogram" theme="light" />
          </div>
          <div className="relative z-10 text-white">
            <p className="text-xs font-bold tracking-[0.14em] text-[#FFD52E] uppercase">
              Member Club
            </p>
            <h2 className="mt-2 font-serif text-4xl leading-tight font-bold">
              Style Beyond{" "}
              <span className="font-script font-bold text-[#FFD52E]">Ordinary.</span>
            </h2>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#E8F5FC]">
              Sign in to access your profile, saved wishlist pieces, loyalty
              points, and seamless checkout across India.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <LoginForm
            nextPath={nextPath}
            passwordResetSuccess={params.reset === "success"}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
