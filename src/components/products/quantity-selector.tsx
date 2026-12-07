"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuantitySelectorProps {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (next: number) => void;
  size?: "sm" | "md";
  className?: string;
}

export function QuantitySelector({
  value,
  min = 1,
  max = 10,
  disabled = false,
  onChange,
  size = "md",
  className,
}: QuantitySelectorProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center overflow-hidden rounded-full border border-blush/75 bg-ivory",
        disabled && "opacity-60",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
        className={cn(
          "flex items-center justify-center text-charcoal transition-colors hover:bg-peach/70 hover:text-aubergine disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer",
          size === "sm" ? "h-9 w-9" : "h-10 w-10",
        )}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        aria-live="polite"
        className={cn(
          "min-w-8 text-center font-medium text-aubergine select-none",
          size === "sm" ? "text-xs" : "min-w-9 text-sm",
        )}
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        className={cn(
          "flex items-center justify-center text-charcoal transition-colors hover:bg-peach/70 hover:text-aubergine disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer",
          size === "sm" ? "h-9 w-9" : "h-10 w-10",
        )}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
