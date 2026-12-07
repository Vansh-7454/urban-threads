"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ProductImage } from "@/types/storefront";
import { cn } from "@/lib/utils";

interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
  activeImageUrl?: string;
}

export function ProductGallery({
  images,
  productName,
  activeImageUrl,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const isDev = process.env.NODE_ENV === "development";

  const matchedIndex = activeImageUrl
    ? images.findIndex((img) => img.url === activeImageUrl)
    : -1;
  const resolvedIndex = matchedIndex >= 0 ? matchedIndex : activeIndex;
  const current = images[resolvedIndex] ?? images[0];

  if (!current) return null;

  return (
    <div className="flex flex-col-reverse gap-4 sm:flex-row">
      {/* Thumbnails */}
      {images.length > 1 ? (
        <div
          className="flex gap-3 overflow-x-auto sm:w-20 sm:flex-col sm:overflow-visible"
          role="tablist"
          aria-label="Product gallery thumbnails"
        >
          {images.map((image, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={image.url + index}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`View image ${index + 1} of ${productName}`}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  "relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-surface-muted transition-all sm:w-20 cursor-pointer",
                  isActive
                    ? "border-plum"
                    : "border-transparent opacity-65 hover:opacity-100",
                )}
              >
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  unoptimized={isDev}
                  sizes="80px"
                  className="object-cover object-top"
                />
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Main Editorial Image */}
      <div className="relative aspect-[3/4] flex-1 overflow-hidden rounded-2xl border border-border bg-surface-muted">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.url + activeIndex}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0.25 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0.25 }}
            transition={{ duration: 0.28 }}
            className="absolute inset-0"
          >
            <Image
              src={current.url}
              alt={current.alt}
              fill
              priority
              unoptimized={isDev}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-top"
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
