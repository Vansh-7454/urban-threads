"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Play, Sparkles } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroSection() {
  const reduced = useReducedMotion();

  return (
    <section
      aria-label="Urban Threads New Season Editorial Hero"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#0B98EB] via-[#1CA5F2] to-[#29AEF6] text-white"
    >
      <div className="relative mx-auto w-full max-w-[1600px] sm:min-h-[640px] lg:h-[690px] xl:h-[730px]">
        {/* Desktop & Tablet Full-Bleed Background Visual (>= sm) */}
        <Image
          src="/images/redesign/hero-indian-fashion.jpg"
          alt="Urban Threads Indian fashion models — a stylish man in cobalt linen and cream trousers alongside a woman in blue jacket, yellow top, crisp white trousers, and red bag on a sunny rooftop ledge"
          fill
          priority
          unoptimized
          sizes="(max-width: 1600px) 100vw, 1600px"
          className="hidden object-cover object-[66%_62%] brightness-[1.05] contrast-[1.04] saturate-[1.14] sm:block lg:object-[center_72%]"
        />

        {/* Bright Sunny Azure Readability Glow on Desktop (>= sm) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#1694E8]/45 via-[#2399DC]/10 to-transparent sm:block"
        />

        {/* Editorial Content Column (Stacks cleanly above hero photo on mobile so text never covers models) */}
        <div className="relative z-10 mx-auto flex max-w-7xl items-center px-4 pt-20 pb-6 sm:h-full sm:min-h-[640px] sm:px-8 sm:pt-20 sm:pb-16 lg:min-h-0 lg:px-10">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="w-full max-w-lg"
          >
            {/* Bright White Studio Eyebrow Pill */}
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-extrabold tracking-[0.14em] text-[#1677BB] uppercase shadow-md sm:mb-4 sm:gap-2 sm:px-4 sm:py-1.5 sm:text-[11px]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#EF3D45]" aria-hidden />
              <span>Men &amp; Women · Style Beyond Ordinary</span>
            </div>

            {/* Crisp Luminous Display + Script Headline */}
            <h1 className="select-none">
              <span className="block font-serif text-3xl leading-[1.06] font-extrabold tracking-tight text-white drop-shadow-[0_3px_12px_rgba(11,94,160,0.45)] sm:text-5xl lg:text-[3.75rem]">
                Meet Your
              </span>
              <span className="font-script mt-0.5 block text-5xl leading-[1] font-bold text-[#FFD52E] drop-shadow-[0_4px_14px_rgba(11,94,160,0.5)] sm:mt-1 sm:text-7xl lg:text-[5.5rem]">
                New Season
              </span>
            </h1>

            {/* Electric Red Editorial Ribbon */}
            <div className="mt-3.5 inline-block -rotate-1 rounded-xl bg-[#EF3D45] px-4 py-1.5 ring-2 ring-white/45 shadow-[0_10px_24px_rgba(239,61,69,0.4)] sm:mt-4 sm:px-5 sm:py-2">
              <p className="text-[11px] font-extrabold tracking-[0.14em] text-white uppercase sm:text-sm">
                Fresh Looks. Bold You.
              </p>
            </div>

            <p className="mt-3.5 max-w-md text-xs leading-relaxed font-semibold text-white drop-shadow-[0_2px_8px_rgba(11,94,160,0.65)] sm:mt-4 sm:text-[15px]">
              Breathable pure Indian flax linen, Supima cotton essentials, and
              coordinated fits crafted for effortless everyday confidence.
            </p>

            {/* Bright Energetic CTA Row */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[11px] font-extrabold tracking-wide text-[#242424] uppercase shadow-lg transition-all hover:-translate-y-0.5 hover:bg-[#FFD52E] sm:px-6 sm:py-3 sm:text-xs"
              >
                <span>Shop New In</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#1677BB] sm:h-4 sm:w-4" />
              </Link>

              <Link
                href="/#brand-story"
                className="group inline-flex items-center gap-2 rounded-full border-2 border-white/70 bg-[#2399DC]/85 py-1 pr-3.5 pl-1 text-[11px] font-extrabold tracking-wide text-white uppercase shadow-md backdrop-blur-xs transition-colors hover:bg-[#1677BB] sm:gap-2.5 sm:py-1.5 sm:pr-4.5 sm:pl-1.5 sm:text-xs"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFD52E] text-[#242424] shadow-xs transition-transform group-hover:scale-105 sm:h-8 sm:w-8">
                  <Play className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" />
                </span>
                <span>See The Story</span>
              </Link>
            </div>

            {/* Bright White & Sunshine Department Pills */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:mt-4 sm:gap-2.5">
              <Link
                href="/category/men"
                className="rounded-full bg-white/95 px-3.5 py-1.5 text-[10px] font-extrabold tracking-wider text-[#1677BB] uppercase shadow-md transition-colors hover:bg-[#2399DC] hover:text-white sm:px-4 sm:text-[11px]"
              >
                Shop Men →
              </Link>
              <Link
                href="/category/women"
                className="rounded-full bg-[#FFD52E] px-3.5 py-1.5 text-[10px] font-extrabold tracking-wider text-[#242424] uppercase shadow-md transition-colors hover:bg-white sm:px-4 sm:text-[11px]"
              >
                Shop Women →
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Dedicated Clean Uncropped Mobile Hero Visual (< sm) sitting cleanly below copy */}
        <div className="relative mx-4 mb-7 overflow-hidden rounded-3xl border-2 border-white/70 shadow-xl sm:hidden">
          <div className="relative aspect-[16/10] w-full bg-[#0B98EB]">
            <Image
              src="/images/redesign/hero-indian-fashion.jpg"
              alt="Urban Threads Indian fashion models in cobalt blue, sunshine yellow, and crisp white outfits"
              fill
              priority
              unoptimized
              sizes="94vw"
              className="object-cover object-[72%_38%] brightness-[1.05] contrast-[1.04] saturate-[1.14]"
            />
          </div>
        </div>

        {/* Clean Shallow White Wave Bottom Edge Transition */}
        <svg
          viewBox="0 0 1440 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-5 w-full sm:h-7 md:h-8"
        >
          <path
            d="M0 24C300 52 620 4 960 22C1200 34 1345 18 1440 8V48H0V24Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>
    </section>
  );
}
