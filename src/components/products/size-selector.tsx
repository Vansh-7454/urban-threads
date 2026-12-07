"use client";

import { cn } from "@/lib/utils";

interface SizeSelectorProps {
  sizes: string[];
  selectedSize: string;
  onSelect: (size: string) => void;
  error?: string;
  onOpenSizeGuide?: () => void;
}

export function SizeSelector({
  sizes,
  selectedSize,
  onSelect,
  error,
  onOpenSizeGuide,
}: SizeSelectorProps) {
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-medium tracking-[0.12em] text-primary uppercase">
          Size{selectedSize ? `: ${selectedSize}` : ""}
        </span>
        {onOpenSizeGuide ? (
          <button
            type="button"
            onClick={onOpenSizeGuide}
            className="text-xs text-muted underline underline-offset-4 transition-colors hover:text-primary"
          >
            Size Guide
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Select size">
        {sizes.map((size) => {
          const isSelected = selectedSize === size;
          return (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(size)}
              className={cn(
                "min-w-12 rounded-xl border px-3.5 py-2.5 text-xs font-bold tracking-[0.08em] uppercase transition-colors cursor-pointer",
                isSelected
                  ? "border-[#1677BB] bg-[#1677BB] text-white shadow-xs"
                  : "border-[#DCEEF9] bg-white text-[#242424] hover:border-[#2399DC] hover:bg-[#E8F5FC]",
              )}
            >
              {size}
            </button>
          );
        })}
      </div>

      {error ? <p className="mt-2 text-xs text-error">{error}</p> : null}
    </div>
  );
}
