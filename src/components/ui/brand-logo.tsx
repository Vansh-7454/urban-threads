import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Single source of truth for the URBAN THREADS brand logo file.
 * To use your own custom logo in the future, simply replace
 * `public/images/brand/logo.svg` (or point this path to your new file, e.g. `/images/brand/logo.png`).
 */
export const BRAND_LOGO_PATH = "/images/brand/logo.svg";

interface BrandLogoProps {
  variant?: "full" | "monogram" | "stacked";
  theme?: "dark" | "light" | "plum" | "butter";
  className?: string;
}

export function BrandLogo({
  variant = "full",
  theme = "dark",
  className,
}: BrandLogoProps) {
  const isLight = theme === "light" || theme === "butter";
  const wordmarkClass = isLight ? "text-white" : "text-[#18181B]";
  const subClass = isLight ? "text-white/80" : "text-[#526071]";

  const LogoMark = (
    <span
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-xl shadow-xs ring-1",
        isLight ? "ring-white/35" : "ring-[#DCEEF9]",
        variant === "stacked" ? "h-12 w-12" : "h-8 w-8 sm:h-9 sm:w-9",
      )}
    >
      <Image
        src={BRAND_LOGO_PATH}
        alt="URBAN THREADS logo"
        fill
        unoptimized
        sizes="48px"
        className="object-contain"
      />
    </span>
  );

  if (variant === "monogram") {
    return (
      <span className={cn("inline-flex items-center", className)}>
        {LogoMark}
      </span>
    );
  }

  if (variant === "stacked") {
    return (
      <span className={cn("inline-flex flex-col items-start gap-2.5", className)}>
        {LogoMark}
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              "font-serif text-2xl font-extrabold tracking-tight",
              wordmarkClass,
            )}
          >
            URBAN THREADS
          </span>
          <span className={cn("text-xs font-medium", subClass)}>
            Style Beyond Ordinary.
          </span>
        </span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2 sm:gap-2.5", className)}>
      {LogoMark}
      <span
        className={cn(
          "whitespace-nowrap font-serif text-sm font-extrabold tracking-tight sm:text-lg md:text-xl",
          wordmarkClass,
        )}
      >
        URBAN THREADS
      </span>
    </span>
  );
}
