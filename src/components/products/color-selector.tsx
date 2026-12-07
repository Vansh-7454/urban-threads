"use client";

import type { ProductColor } from "@/types/storefront";
import { cn } from "@/lib/utils";

interface ColorSelectorProps {
  colors: ProductColor[];
  selectedColor: string;
  onSelect: (color: ProductColor) => void;
  error?: string;
}

export function ColorSelector({
  colors,
  selectedColor,
  onSelect,
  error,
}: ColorSelectorProps) {
  return (
    <div>
      <span className="mb-2.5 block text-xs font-medium tracking-[0.12em] text-primary uppercase">
        Colour{selectedColor ? `: ${selectedColor}` : ""}
      </span>

      <div
        className="flex flex-wrap items-center gap-3"
        role="radiogroup"
        aria-label="Select colour"
      >
        {colors.map((color) => {
          const isSelected = selectedColor === color.name;
          return (
            <button
              key={color.name}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={color.name}
              title={color.name}
              onClick={() => onSelect(color)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border p-0.5 transition-all cursor-pointer",
                isSelected
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-primary/60",
              )}
            >
              <span
                className="h-full w-full rounded-full border border-black/10"
                style={{ backgroundColor: color.hex }}
              />
            </button>
          );
        })}
      </div>

      {error ? <p className="mt-2 text-xs text-error">{error}</p> : null}
    </div>
  );
}
