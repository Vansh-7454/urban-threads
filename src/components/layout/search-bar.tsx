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
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SerializedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
    if (!open || trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=5`,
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
    }, 220);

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
          type="search"
          value={query}
          autoFocus={autoFocus}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search products"
          className="w-full border border-border bg-surface py-2.5 pr-10 pl-10 text-sm text-primary placeholder:text-muted/70 focus:border-primary focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted transition-colors hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </form>

      {open && query.trim().length >= 2 ? (
        <div className="absolute right-0 left-0 z-40 mt-1 border border-border bg-surface shadow-sm">
          {loading ? (
            <div className="px-4 py-4 text-xs text-muted">Searching...</div>
          ) : suggestions.length > 0 ? (
            <ul>
              {suggestions.map((product) => (
                <li
                  key={product.id}
                  className="border-b border-border/60 last:border-b-0"
                >
                  <Link
                    href={`/product/${product.slug}`}
                    onClick={() => {
                      setOpen(false);
                      onResultSelect?.();
                    }}
                    className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface-muted"
                  >
                    <div className="relative h-12 w-9 shrink-0 overflow-hidden bg-surface-muted">
                      <Image
                        src={product.thumbnail || product.images[0]?.url || ""}
                        alt={product.name}
                        fill
                        sizes="36px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-primary">
                        {product.name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {formatINR(product.price)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-medium tracking-[0.12em] text-accent uppercase transition-colors hover:bg-surface-muted cursor-pointer"
                >
                  View all results for &ldquo;{query.trim()}&rdquo;
                </button>
              </li>
            </ul>
          ) : (
            <div className="px-4 py-4 text-sm text-muted">
              No matching pieces for &ldquo;{query.trim()}&rdquo;.
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
