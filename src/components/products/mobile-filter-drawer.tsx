"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { FilterSidebar } from "@/components/products/filter-sidebar";
import { Button } from "@/components/ui/button";
import type {
  ColorFamilySlug,
  ProductCategorySlug,
  ShopFilterState,
} from "@/types/storefront";

interface MobileFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  resultCount: number;
  filters: ShopFilterState;
  onToggleCategory: (slug: ProductCategorySlug) => void;
  onChangeGender: (gender: ShopFilterState["gender"]) => void;
  onChangeColorFamily: (family: ColorFamilySlug | "all") => void;
  onToggleSize: (size: string) => void;
  onToggleColor: (colorName: string) => void;
  onChangePriceRange: (range: ShopFilterState["priceRange"]) => void;
  onToggleInStockOnly: () => void;
  onClearAll: () => void;
  hideCategories?: boolean;
}

export function MobileFilterDrawer({
  open,
  onClose,
  resultCount,
  filters,
  onToggleCategory,
  onChangeGender,
  onChangeColorFamily,
  onToggleSize,
  onToggleColor,
  onChangePriceRange,
  onToggleInStockOnly,
  onClearAll,
  hideCategories = false,
}: MobileFilterDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-charcoal/45"
            onClick={onClose}
            aria-hidden
          />

          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 flex w-full max-w-sm flex-col bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border bg-white px-5 py-4">
              <span className="font-display text-base font-bold text-charcoal">
                Filter &amp; Refine
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="p-1 text-charcoal hover:text-navy"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              <FilterSidebar
                filters={filters}
                onToggleCategory={onToggleCategory}
                onChangeGender={onChangeGender}
                onChangeColorFamily={onChangeColorFamily}
                onToggleSize={onToggleSize}
                onToggleColor={onToggleColor}
                onChangePriceRange={onChangePriceRange}
                onToggleInStockOnly={onToggleInStockOnly}
                onClearAll={onClearAll}
                hideCategories={hideCategories}
              />
            </div>

            <div className="flex items-center gap-3 border-t border-border bg-white px-5 py-4">
              <Button variant="outline" onClick={onClearAll} className="flex-1">
                Reset
              </Button>
              <Button onClick={onClose} className="flex-1">
                Show {resultCount}
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
