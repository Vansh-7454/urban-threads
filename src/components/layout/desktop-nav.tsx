"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface MegaMenuGroup {
  id: string;
  label: string;
  items: Array<{ label: string; href: string }>;
  thumbnails: Array<{ label: string; href: string; image: string }>;
}

const MEGA_MENUS: MegaMenuGroup[] = [
  {
    id: "collections",
    label: "Collections",
    items: [
      { label: "All Showroom Pieces", href: "/shop" },
      { label: "Bestsellers", href: "/collections/bestsellers" },
      { label: "Trending Now", href: "/collections/trending" },
      { label: "Everyday Essentials", href: "/collections/everyday-essentials" },
      { label: "Workwear", href: "/collections/workwear" },
      { label: "Weekend Collection", href: "/collections/weekend-collection" },
      { label: "Streetwear", href: "/collections/streetwear" },
      { label: "Travel Collection", href: "/collections/travel-collection" },
    ],
    thumbnails: [
      {
        label: "Everyday Essentials",
        href: "/collections/everyday-essentials",
        image: "/images/products/supima-tee-ivory.jpg",
      },
      {
        label: "Weekend Linen",
        href: "/collections/weekend-collection",
        image: "/images/products/women-coord-set-olive.jpg",
      },
      {
        label: "City Streetwear",
        href: "/collections/streetwear",
        image: "/images/products/terracotta-hoodie.jpg",
      },
    ],
  },
  {
    id: "men",
    label: "Men",
    items: [
      { label: "Shop All Men", href: "/category/men" },
      { label: "T-shirts & Oversized Tees", href: "/category/t-shirts?gender=men" },
      { label: "Pique Polos", href: "/category/polos" },
      { label: "Linen & Oxford Shirts", href: "/category/shirts?gender=men" },
      { label: "Selvedge Jeans", href: "/category/jeans?gender=men" },
      { label: "Cargo Trousers & Shorts", href: "/category/trousers?gender=men" },
      { label: "Hoodies & Fleece", href: "/category/hoodies?gender=men" },
      { label: "Bombers & Overshirts", href: "/category/jackets?gender=men" },
    ],
    thumbnails: [
      {
        label: "Linen Shirts",
        href: "/category/shirts?gender=men",
        image: "/images/products/linen-shirt-sand.jpg",
      },
      {
        label: "Pique Polos",
        href: "/category/polos",
        image: "/images/products/men-polo-navy.jpg",
      },
      {
        label: "Oxford Sky",
        href: "/category/shirts?gender=men",
        image: "/images/products/men-oxford-shirt-sky.jpg",
      },
    ],
  },
  {
    id: "women",
    label: "Women",
    items: [
      { label: "Shop All Women", href: "/category/women" },
      { label: "Ribbed Tops & Co-ords", href: "/category/tops" },
      { label: "Organic Cotton Tees", href: "/category/t-shirts?gender=women" },
      { label: "Pure Linen Shirts", href: "/category/shirts?gender=women" },
      { label: "Midi Dresses", href: "/category/dresses" },
      { label: "Wide-Leg Jeans", href: "/category/jeans?gender=women" },
      { label: "Tailored Trousers", href: "/category/trousers?gender=women" },
      { label: "Sweatshirts & Jackets", href: "/category/hoodies?gender=women" },
    ],
    thumbnails: [
      {
        label: "Midi Dresses",
        href: "/category/dresses",
        image: "/images/products/women-midi-dress-burgundy.jpg",
      },
      {
        label: "Tailored Denim",
        href: "/category/jeans?gender=women",
        image: "/images/products/women-wide-jeans-ecru.jpg",
      },
      {
        label: "Cropped Twill",
        href: "/category/jackets?gender=women",
        image: "/images/products/women-cropped-jacket-sand.jpg",
      },
    ],
  },
];

interface DesktopNavProps {
  overlay?: boolean;
}

export function DesktopNav({ overlay = false }: DesktopNavProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isDev = process.env.NODE_ENV === "development";

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenu(null);
    }, 140);
  }, [cancelClose]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
      cancelClose();
    };
  }, [cancelClose]);

  const activeGroup = MEGA_MENUS.find((group) => group.id === openMenu) ?? null;

  return (
    <nav
      ref={navRef}
      aria-label="Primary navigation"
      className="hidden items-center gap-0.5 lg:flex xl:gap-1"
      onMouseLeave={scheduleClose}
    >
      <Link
        href="/shop"
        onMouseEnter={() => {
          cancelClose();
          setOpenMenu(null);
        }}
        className={cn(
          "rounded-full px-3 py-2 text-sm font-semibold transition-colors",
          overlay
            ? "text-white hover:bg-white/15 hover:text-[#FFD52E]"
            : "text-[#242424] hover:bg-[#E8F5FC] hover:text-[#1677BB]",
        )}
      >
        Shop
      </Link>

      <Link
        href="/collections/new-arrivals"
        onMouseEnter={() => {
          cancelClose();
          setOpenMenu(null);
        }}
        className={cn(
          "rounded-full px-3 py-2 text-sm font-semibold transition-colors",
          overlay
            ? "text-white hover:bg-white/15 hover:text-[#FFD52E]"
            : "text-[#242424] hover:bg-[#E8F5FC] hover:text-[#1677BB]",
        )}
      >
        New In
      </Link>

      {MEGA_MENUS.map((group) => {
        const isOpen = openMenu === group.id;
        return (
          <div
            key={group.id}
            className="relative"
            onMouseEnter={() => {
              cancelClose();
              setOpenMenu(group.id);
            }}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() =>
                setOpenMenu((prev) => (prev === group.id ? null : group.id))
              }
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold transition-colors cursor-pointer",
                overlay
                  ? isOpen
                    ? "bg-white/20 text-[#FFD52E]"
                    : "text-white hover:bg-white/15 hover:text-[#FFD52E]"
                  : isOpen
                    ? "bg-[#E8F5FC] text-[#1677BB]"
                    : "text-[#242424] hover:bg-[#E8F5FC] hover:text-[#1677BB]",
              )}
            >
              <span>{group.label}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  isOpen && (overlay ? "rotate-180 text-[#FFD52E]" : "rotate-180 text-[#2399DC]"),
                )}
                aria-hidden
              />
            </button>
          </div>
        );
      })}

      <Link
        href="/#outfit-inspiration"
        onMouseEnter={() => {
          cancelClose();
          setOpenMenu(null);
        }}
        className={cn(
          "rounded-full px-3 py-2 text-sm font-semibold transition-colors",
          overlay
            ? "text-white hover:bg-white/15 hover:text-[#FFD52E]"
            : "text-[#242424] hover:bg-[#FFF5C7] hover:text-[#242424]",
        )}
      >
        Inspiration
      </Link>

      <Link
        href="/shop?sort=price-asc"
        onMouseEnter={() => {
          cancelClose();
          setOpenMenu(null);
        }}
        className={cn(
          "ml-0.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-colors",
          overlay
            ? "bg-[#EF3D45] text-white shadow-xs hover:bg-[#d92b33]"
            : "bg-[#FCE7E8] text-[#EF3D45] hover:bg-[#EF3D45] hover:text-white",
        )}
      >
        Sale
      </Link>

      <AnimatePresence>
        {activeGroup ? (
          <motion.div
            key={activeGroup.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className="absolute top-full right-0 left-0 z-50 border-b border-[#D6E4F0] bg-white shadow-xl"
          >
            <div className="mx-auto grid max-w-7xl grid-cols-12 gap-8 px-6 py-8">
              <div className="col-span-4 border-r border-[#E2E8F0] pr-6">
                <p className="text-xs font-bold tracking-[0.14em] text-[#2399DC] uppercase">
                  {activeGroup.label}
                </p>
                <ul className="mt-4 grid grid-cols-1 gap-2.5">
                  {activeGroup.items.map((item) => (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="text-sm font-medium text-[#242424] transition-colors hover:text-[#2399DC]"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="col-span-8">
                <p className="text-xs font-bold tracking-[0.14em] text-[#526071] uppercase">
                  Featured Capsules
                </p>
                <div className="mt-4 grid grid-cols-3 gap-5">
                  {activeGroup.thumbnails.map((thumb) => (
                    <Link
                      key={thumb.label}
                      href={thumb.href}
                      onClick={() => setOpenMenu(null)}
                      className="group overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#E8F5FC]/45 transition-all hover:border-[#2399DC]"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-white">
                        <Image
                          src={thumb.image}
                          alt={thumb.label}
                          fill
                          unoptimized={isDev}
                          sizes="220px"
                          className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <p className="px-3.5 py-2.5 text-sm font-semibold text-[#242424] group-hover:text-[#1677BB]">
                        {thumb.label}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </nav>
  );
}
