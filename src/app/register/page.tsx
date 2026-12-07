import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { RegisterForm } from "@/components/account/register-form";
import { BrandLogo } from "@/components/ui/brand-logo";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Register for an Urban Threads showroom account.",
};

interface RegisterPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;
  const rawNext = sanitizeRedirectPath(params.next, "/account");
  const nextPath =
    rawNext.startsWith("/admin") || rawNext.startsWith("/platform")
      ? "/account"
      : rawNext;

  const currentUser = await getCurrentUser();
  if (currentUser?.role === "customer") {
    redirect(nextPath);
  }

  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        <div className="relative hidden overflow-hidden rounded-3xl border border-[#DCEEF9] bg-[#1677BB] lg:col-span-5 lg:flex lg:min-h-[680px] lg:flex-col lg:justify-between lg:p-10">
          <Image
            src="/images/redesign/fashion-journal-editorial.jpg"
            alt="Urban Threads contemporary fashion editorial"
            fill
            unoptimized={isDev}
            sizes="480px"
            className="object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1677BB]/90 via-[#1677BB]/35 to-transparent" />
          <div className="relative z-10">
            <BrandLogo variant="monogram" theme="light" />
          </div>
          <div className="relative z-10 text-white">
            <p className="text-xs font-bold tracking-[0.14em] text-[#FFD52E] uppercase">
              Private Access
            </p>
            <h2 className="mt-2 font-serif text-4xl leading-tight font-bold">
              Join Urban{" "}
              <span className="font-script font-bold text-[#FFD52E]">Threads.</span>
            </h2>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#E8F5FC]">
              Create your account for seasonal drops, saved preferences,
              rewards, and effortless checkout across India.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <RegisterForm nextPath={nextPath} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
