import { getDiscountPercentage } from "@/data/products";
import { cn, formatINR } from "@/lib/utils";

interface PriceDisplayProps {
  price: number;
  originalPrice?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PriceDisplay({
  price,
  originalPrice,
  size = "md",
  className,
}: PriceDisplayProps) {
  const discount = getDiscountPercentage(price, originalPrice);

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <span
        className={cn(
          "font-extrabold text-[#242424]",
          size === "sm" && "text-sm",
          size === "md" && "text-base",
          size === "lg" && "text-2xl text-[#1677BB]",
        )}
      >
        {formatINR(price)}
      </span>

      {originalPrice && originalPrice > price ? (
        <span
          className={cn(
            "text-[#71717A] line-through",
            size === "lg" ? "text-base" : "text-[11px]",
          )}
        >
          {formatINR(originalPrice)}
        </span>
      ) : null}

      {discount ? (
        <span
          className={cn(
            "rounded-full bg-[#EF3D45] px-2 py-0.5 font-extrabold text-white uppercase",
            size === "lg" ? "text-[11px] tracking-[0.08em]" : "text-[9px]",
          )}
        >
          {discount}% OFF
        </span>
      ) : null}
    </div>
  );
}
