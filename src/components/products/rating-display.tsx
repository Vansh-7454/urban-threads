import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface RatingDisplayProps {
  rating: number;
  reviewCount?: number;
  compact?: boolean;
  className?: string;
}

export function RatingDisplay({
  rating,
  reviewCount,
  compact = false,
  className,
}: RatingDisplayProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        compact && "rounded-full bg-[#FFF5C7] px-2 py-0.5",
        className,
      )}
      aria-label={`Rated ${rating} out of 5${reviewCount ? ` from ${reviewCount} reviews` : ""}`}
    >
      <div className="flex items-center gap-0.5 text-[#E5A000]">
        {compact ? (
          <Star className="h-3 w-3 fill-[#FFD52E] text-[#E5A000]" aria-hidden />
        ) : (
          Array.from({ length: 5 }).map((_, index) => (
            <Star
              key={index}
              className={cn(
                "h-3.5 w-3.5",
                index < Math.round(rating)
                  ? "fill-[#FFD52E] text-[#E5A000]"
                  : "text-[#DCEEF9]",
              )}
              aria-hidden
            />
          ))
        )}
      </div>
      <span className="font-bold text-[#242424]">{rating.toFixed(1)}</span>
      {typeof reviewCount === "number" ? (
        <span className="text-[#525252]">({reviewCount})</span>
      ) : null}
    </div>
  );
}
