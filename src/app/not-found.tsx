import Link from "next/link";
import { ArrowLeft, Search, ShoppingBag } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#E8F5FC] via-white to-[#FFF5C7]/60 px-4 py-16 text-center text-[#242424]">
      <Link href="/" className="mb-8 inline-block">
        <BrandLogo theme="dark" />
      </Link>

      <div className="w-full max-w-lg rounded-3xl border border-[#DCEEF9] bg-white p-8 shadow-md sm:p-12">
        <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#242424] uppercase">
          404 · Page Not Found
        </span>
        <h1 className="mt-4 font-serif text-4xl font-bold text-[#242424] sm:text-5xl">
          Oops, Wrong <span className="font-script text-[#EF3D45]">Rack.</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#525252]">
          The piece or page you are looking for may have moved, been archived,
          or followed an outdated link.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className={buttonClasses({ size: "md" })}>
            <ArrowLeft className="h-4 w-4" />
            <span>Return Home</span>
          </Link>
          <Link
            href="/shop"
            className={buttonClasses({ variant: "secondary", size: "md" })}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Browse All Pieces</span>
          </Link>
          <Link
            href="/search"
            className={buttonClasses({ variant: "outline", size: "md" })}
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
