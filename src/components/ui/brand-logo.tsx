import { cn } from "@/lib/utils";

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
  const ringBg = isLight ? "#FFD52E" : "#2399DC";
  const monogramStroke = isLight ? "#242424" : "#FFFFFF";
  const dotFill = "#EF3D45";
  const wordmarkClass = isLight ? "text-white" : "text-[#242424]";
  const subClass = isLight ? "text-white/80" : "text-[#526071]";

  const Monogram = (
    <svg
      viewBox="0 0 38 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0",
        variant === "stacked" ? "h-11 w-11" : "h-7 w-7 sm:h-9 sm:w-9",
      )}
      aria-hidden="true"
    >
      <circle cx="19" cy="19" r="18" fill={ringBg} />
      <path
        d="M11.5 13V20.2C11.5 23.1 13.85 25.5 16.75 25.5C19.65 25.5 22 23.1 22 20.2V13"
        stroke={monogramStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M19.5 13.5H27.5M23.5 13.5V25.5"
        stroke={monogramStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="27.5" cy="24.5" r="2" fill={dotFill} />
    </svg>
  );

  if (variant === "monogram") {
    return (
      <span className={cn("inline-flex items-center", className)}>
        {Monogram}
      </span>
    );
  }

  if (variant === "stacked") {
    return (
      <span className={cn("inline-flex flex-col items-start gap-2.5", className)}>
        {Monogram}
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
      {Monogram}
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
