"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { SerializedProduct } from "@/types/catalog";
import { cn, formatINR } from "@/lib/utils";

interface SearchBarProps {
  initialQuery?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onSearchSubmit?: (query: string) => void;
  onResultSelect?: () => void;
  className?: string;
}

const POPULAR_SEARCHES = [
  "T-Shirts",
  "Linen Shirts",
  "Jeans",
  "Hoodies",
  "Dresses",
  "Jackets",
];

export function SearchBar({
  initialQuery = "",
  placeholder = "Search linen shirts, Supima tees, jeans...",
  autoFocus = false,
  onSearchSubmit,
  onResultSelect,
  className,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(autoFocus);
  const [suggestions, setSuggestions] = useState<SerializedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDev = process.env.NODE_ENV === "development";

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 1) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const json = (await res.json()) as {
          success: boolean;
          products?: SerializedProduct[];
        };
        setSuggestions(json.success && json.products ? json.products : []);
      } catch {
        // Ignore aborted or transient fetch errors in live suggestions
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    } else {
      router.push(
        trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search",
      );
    }
    onResultSelect?.();
  }

  function handleClear() {
    setQuery("");
    setSuggestions([]);
    setOpen(false);
    if (onSearchSubmit) {
      onSearchSubmit("");
    }
  }

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form onSubmit={handleSubmit} role="search" className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          id="store-search-input"
          name="q"
          type="search"
          autoComplete="off"
          value={query}
          autoFocus={autoFocus}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search products"
          className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-[#242424] shadow-2xs placeholder:text-[#526071]/75 focus:border-[#2399DC] focus:ring-2 focus:ring-[#2399DC]/20 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted transition-colors hover:text-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </form>

      {open && query.trim().length === 0 ? (
        <div className="absolute right-0 left-0 z-50 mt-2 rounded-2xl border border-[#D6E4F0] bg-white p-3.5 shadow-xl">
          <p className="mb-2 text-[11px] font-bold tracking-[0.12em] text-[#526071] uppercase">
            Popular Searches
          </p>
          <div className="flex flex-wrap gap-2">
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  setOpen(true);
                }}
                className="rounded-full border border-[#DCEEF9] bg-[#F5FAFE] px-3 py-1.5 text-xs font-semibold text-[#1677BB] transition-colors hover:bg-[#2399DC] hover:text-white cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {open && query.trim().length >= 1 ? (
        <div className="absolute right-0 left-0 z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-[#D6E4F0] bg-white shadow-xl">
          {loading ? (
            <div className="px-4 py-4 text-xs font-medium text-[#526071]">
              Searching catalog...
            </div>
          ) : suggestions.length > 0 ? (
            <ul>
              {suggestions.map((product) => {
                const imgUrl = product.thumbnail || product.images[0]?.url || "";
                return (
                  <li
                    key={product.id}
                    className="border-b border-[#E2E8F0]/70 last:border-b-0"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      onClick={() => {
                        setOpen(false);
                        onResultSelect?.();
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[#E8F5FC]/60"
                    >
                      <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-[#F4F7FB]">
                        {imgUrl ? (
                          <Image
                            src={imgUrl}
                            alt={product.name}
                            fill
                            unoptimized={isDev || imgUrl.startsWith("/api/media/")}
                            sizes="36px"
                            className="object-cover object-top"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#242424]">
                          {product.name}
                        </p>
                        <p className="truncate text-xs font-bold text-[#1677BB]">
                          {formatINR(product.price)}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
              <li className="border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full px-4 py-3 text-left text-xs font-extrabold tracking-[0.1em] text-[#1677BB] uppercase transition-colors hover:bg-[#E8F5FC] cursor-pointer"
                >
                  View all results for &ldquo;{query.trim()}&rdquo; →
                </button>
              </li>
            </ul>
          ) : (
            <div className="px-4 py-4 text-sm text-[#526071]">
              No matching pieces for &ldquo;{query.trim()}&rdquo;.
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
