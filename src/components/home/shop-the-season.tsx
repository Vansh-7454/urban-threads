"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface SeasonCard {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  image: string;
  accentBg: string;
  accentRing: string;
}

const SEASON_CARDS: SeasonCard[] = [
  {
    id: "sunny-days",
    label: "Sunny Days",
    subtitle: "Breathable Linens",
    href: "/collections/weekend-collection",
    image: "/images/redesign/season-sunny-days.jpg",
    accentBg: "bg-[#FFD52E]",
    accentRing: "hover:ring-[#FFD52E]",
  },
  {
    id: "everyday-essentials",
    label: "Everyday Essentials",
    subtitle: "Crisp Core Fits",
    href: "/collections/everyday-essentials",
    image: "/images/redesign/season-everyday-essentials.jpg",
    accentBg: "bg-[#2399DC]",
    accentRing: "hover:ring-[#2399DC]",
  },
  {
    id: "city-vibes",
    label: "City Vibes",
    subtitle: "Statement Layers",
    href: "/collections/trending",
    image: "/images/redesign/season-city-vibes.jpg",
    accentBg: "bg-[#EF3D45]",
    accentRing: "hover:ring-[#EF3D45]",
  },
  {
    id: "weekend-looks",
    label: "Weekend Looks",
    subtitle: "Relaxed Silhouettes",
    href: "/category/women",
    image: "/images/redesign/season-weekend-looks.jpg",
    accentBg: "bg-[#1677BB]",
    accentRing: "hover:ring-[#1677BB]",
  },
];

export function ShopTheSeason() {
  const trackRef = useRef<HTMLDivElement>(null);
  const isDev = process.env.NODE_ENV === "development";

  function scrollByCard(direction: "left" | "right") {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  }

  return (
    <section
      id="shop-the-season"
      aria-label="Shop the Season"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="relative inline-block">
            <h2 className="font-script text-4xl font-bold text-[#242424] sm:text-5xl">
              Shop the Season
            </h2>
            <span
              aria-hidden="true"
              className="mt-0.5 block h-1.5 w-36 rounded-full bg-[#FFD52E]"
            />
          </div>
          <p className="mt-2 text-xs font-medium text-[#525252] sm:text-sm">
            Curated mood-based drops crafted for Indian sunlight and modern city life.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCard("left")}
            aria-label="Scroll seasonal collections left"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCEEF9] bg-white text-[#242424] shadow-xs transition-colors hover:border-[#2399DC] hover:bg-[#E8F5FC] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard("right")}
            aria-label="Scroll seasonal collections right"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCEEF9] bg-white text-[#242424] shadow-xs transition-colors hover:border-[#2399DC] hover:bg-[#E8F5FC] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="mt-7 grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[46%] lg:grid-flow-row lg:grid-cols-4 lg:overflow-visible"
      >
        {SEASON_CARDS.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            className={`group relative snap-start overflow-hidden rounded-[26px] ${card.accentBg} p-1.5 shadow-sm ring-2 ring-transparent transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${card.accentRing}`}
          >
            <div className="relative aspect-[3/4] overflow-hidden rounded-[20px]">
              <Image
                src={card.image}
                alt={`${card.label} seasonal fashion edit`}
                fill
                quality={78}
                unoptimized={isDev}
                sizes="(max-width: 640px) 78vw, (max-width: 1024px) 46vw, 25vw"
                className="object-cover object-top contrast-[1.03] saturate-[1.04] transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
              <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 px-3.5 py-2.5 text-center shadow-sm backdrop-blur-xs">
                <p className="text-xs font-extrabold tracking-[0.1em] text-[#242424] uppercase">
                  {card.label}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#525252]">
                  {card.subtitle}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
