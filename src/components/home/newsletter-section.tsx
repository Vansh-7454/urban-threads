"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { emailSchema } from "@/lib/validation";
import type { ApiResponse } from "@/types";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMessage, setSubscribedMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = emailSchema.safeParse(email);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Please enter a valid email address.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: result.data, source: "homepage" }),
      });
      const json = (await res.json()) as ApiResponse<{
        email: string;
        alreadySubscribed: boolean;
      }>;
      if (!res.ok || !json.success) {
        setError(
          !json.success
            ? json.error.message
            : "Could not save your subscription right now.",
        );
        return;
      }

      setSubscribedMessage(
        json.data.alreadySubscribed
          ? "You are already on the URBAN THREADS insiders list."
          : "Welcome! You are subscribed to new drops & style edits.",
      );
      setEmail("");
    } catch {
      setError("Network error while subscribing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Newsletter signup"
      className="relative overflow-hidden bg-gradient-to-r from-[#2399DC] via-[#1D88CC] to-[#1677BB] text-white"
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:px-8 lg:py-12">
        <div className="flex items-center gap-4 text-center lg:text-left">
          <div>
            <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <h2 className="font-script text-4xl font-bold text-[#FFD52E] sm:text-5xl">
                Stay in Style
              </h2>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[#FFD52E]">
                <Mail className="h-4 w-4" aria-hidden />
              </span>
            </div>
            <p className="mt-1.5 max-w-md text-sm text-white/90">
              Be the first to know about fresh Indian textile drops, seasonal capsules &amp; subscriber-only offers.
            </p>
          </div>
        </div>

        <div className="w-full max-w-md">
          {subscribedMessage ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-[#242424] shadow-md">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>{subscribedMessage}</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Enter your email"
                  aria-label="Email address for newsletter"
                  aria-invalid={error ? "true" : undefined}
                  className="flex-1 rounded-xl border-2 border-transparent bg-white px-4 py-3 text-sm text-[#242424] placeholder:text-[#526071] focus:border-[#FFD52E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF3D45] px-6 py-3 text-xs font-bold tracking-wider text-white uppercase shadow-sm transition-colors hover:bg-[#D92D36] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>Subscribe</span>
                </button>
              </div>
              {error ? (
                <p className="mt-2 rounded-lg bg-[#FCE7E8] px-3 py-1 text-xs font-semibold text-[#EF3D45]">
                  {error}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
