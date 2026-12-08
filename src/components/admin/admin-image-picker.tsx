"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  Images,
  Link2,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";

interface GalleryItem {
  url: string;
  label: string;
  group: string;
}

interface AdminImageFieldProps {
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: "products" | "categories" | "brand";
  label?: string;
  helperText?: string;
  required?: boolean;
}

function normalizeImageUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // If the user pastes a Google Images wrapper link (`google.com/imgres?...&imgurl=...`),
  // automatically extract the direct underlying image URL.
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      if (
        parsed.hostname.includes("google.") &&
        parsed.pathname.includes("/imgres")
      ) {
        const extracted = parsed.searchParams.get("imgurl");
        if (extracted && extracted.startsWith("https://")) {
          return extracted;
        }
      }
    }
  } catch {
    // Keep original input if not yet a complete URL while typing
  }

  return trimmed;
}

export function AdminImageField({
  value,
  onChange,
  folder = "products",
  label,
  helperText,
  required = false,
}: AdminImageFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  const isDev = process.env.NODE_ENV === "development";
  const hasValidPreview =
    value.trim().startsWith("/") || value.trim().startsWith("https://");

  async function handleFileSelected(file: File | undefined) {
    if (!file || uploading) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });
      const json = (await res.json()) as ApiResponse<{ url: string }>;
      if (!res.ok || !json.success) {
        setUploadError(
          !json.success ? json.error.message : "Failed to upload photo.",
        );
        return;
      }
      onChange(json.data.url);
    } catch {
      setUploadError("Unable to upload image right now.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function openGallery() {
    setGalleryOpen(true);
    if (galleryItems.length > 0) return;
    setGalleryLoading(true);
    try {
      const res = await fetch("/api/admin/upload", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<{ images: GalleryItem[] }>;
      if (res.ok && json.success) {
        setGalleryItems(json.data.images);
      }
    } finally {
      setGalleryLoading(false);
    }
  }

  return (
    <div className="space-y-2.5">
      {label ? (
        <span className="block text-xs font-semibold text-charcoal/80">
          {label}
          {required ? " *" : ""}
        </span>
      ) : null}

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-blush/70 bg-white p-3.5">
        <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-blush/60 bg-peach/35">
          {hasValidPreview ? (
            <Image
              src={value}
              alt="Selected photo"
              fill
              unoptimized={
                isDev ||
                value.startsWith("/uploads/") ||
                value.startsWith("/api/media/") ||
                value.startsWith("https://")
              }
              sizes="64px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-charcoal/45">
              No photo
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                <span>{hasValidPreview ? "Change Photo" : "Upload Photo"}</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void openGallery()}
          >
            <Images className="h-3.5 w-3.5" />
            <span>Choose from Gallery</span>
          </Button>

          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-charcoal/65 hover:text-aubergine cursor-pointer"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{showUrlInput ? "Hide Link" : "Paste Link"}</span>
          </button>

          {value && !required ? (
            <button
              type="button"
              onClick={() => onChange("")}
              className="px-2 py-1 text-xs font-medium text-error hover:underline cursor-pointer"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {showUrlInput ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(normalizeImageUrlInput(e.target.value))}
          placeholder="Direct image URL (https://... .jpg/.png/.webp) or /uploads/..."
          className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2 text-xs text-charcoal focus:border-plum focus:outline-none"
        />
      ) : null}

      {helperText ? (
        <p className="text-xs text-charcoal/60">{helperText}</p>
      ) : null}

      {uploadError ? (
        <p className="text-xs font-medium text-error">{uploadError}</p>
      ) : null}

      {galleryOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-3xl border border-blush/70 bg-ivory shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-blush/45 px-6 py-4">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-aubergine">
                  Studio Image Library
                </h3>
                <p className="text-xs text-charcoal/65">
                  Click any photo below to select it immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="rounded-full p-1.5 text-charcoal/65 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {galleryLoading ? (
                <div className="flex items-center justify-center py-12 text-xs text-charcoal/70">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-plum" />
                  Loading studio photos...
                </div>
              ) : galleryItems.length === 0 ? (
                <p className="py-12 text-center text-sm text-charcoal/70">
                  No images found yet. Upload a photo from your computer first.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {galleryItems.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => {
                        onChange(item.url);
                        setGalleryOpen(false);
                      }}
                      className={cn(
                        "group overflow-hidden rounded-2xl border bg-white p-1.5 text-left transition-all hover:border-plum cursor-pointer",
                        value === item.url
                          ? "border-plum ring-2 ring-plum/40"
                          : "border-blush/60",
                      )}
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-peach/30">
                        <Image
                          src={item.url}
                          alt={item.label}
                          fill
                          unoptimized={isDev || item.url.startsWith("/uploads/")}
                          sizes="140px"
                          className="object-cover transition-transform group-hover:scale-105"
                        />
                      </div>
                      <p className="mt-1.5 truncate px-1 text-[10px] font-medium capitalize text-charcoal/80">
                        {item.label}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
