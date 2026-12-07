"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedPublicReview } from "@/types/admin";

interface ProductReviewsSectionProps {
  productId: string;
  productSlug: string;
}

export function ProductReviewsSection({
  productId,
  productSlug,
}: ProductReviewsSectionProps) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<SerializedPublicReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadApprovedReviews() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/reviews?productId=${encodeURIComponent(productId)}&slug=${encodeURIComponent(productSlug)}`,
          { cache: "no-store" },
        );
        const payload = (await res.json()) as ApiResponse<{
          reviews: SerializedPublicReview[];
        }>;
        if (!cancelled && res.ok && payload.success) {
          setReviews(payload.data.reviews);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadApprovedReviews();
    return () => {
      cancelled = true;
    };
  }, [productId, productSlug]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          productSlug,
          rating,
          title,
          comment,
        }),
      });
      const payload = (await res.json()) as ApiResponse<{ message: string }>;

      if (!res.ok || !payload.success) {
        setFeedback({
          tone: "error",
          message: !payload.success
            ? payload.error.message
            : "Unable to submit review right now.",
        });
        return;
      }

      setTitle("");
      setComment("");
      setRating(5);
      setFormOpen(false);
      setFeedback({
        tone: "success",
        message: payload.data.message,
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Unable to connect to the server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="product-reviews-heading"
      className="mt-20 border-t border-blush/55 pt-14"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-plum uppercase">
            Verified Showroom Impressions
          </p>
          <h2
            id="product-reviews-heading"
            className="mt-1.5 font-serif text-3xl font-semibold text-aubergine"
          >
            Customer Reviews {reviews.length > 0 ? `(${reviews.length})` : ""}
          </h2>
        </div>

        {user ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setFormOpen((prev) => !prev);
              setFeedback(null);
            }}
          >
            {formOpen ? "Close Form" : "Write a Review"}
          </Button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/product/${productSlug}`)}`}
            className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-aubergine"
          >
            Sign in to write a review
          </Link>
        )}
      </div>

      {feedback ? (
        <div
          role="status"
          className={`mt-6 flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed ${
            feedback.tone === "error"
              ? "border-error/35 bg-error/8 text-error"
              : "border-sage/65 bg-sage/15 text-aubergine"
          }`}
        >
          {feedback.tone === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {formOpen && user ? (
        <form
          onSubmit={handleSubmit}
          className="mt-6 max-w-2xl space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
        >
          <div>
            <span className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase">
              Your Rating
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={cn(
                      "h-5 w-5 transition-colors",
                      star <= rating
                        ? "fill-caramel text-caramel"
                        : "text-blush",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Review Headline"
            name="reviewTitle"
            placeholder="e.g. Breathable fabric and clean drape"
            disabled={submitting}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div>
            <label
              htmlFor="review-comment"
              className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
            >
              Your Experience
            </label>
            <textarea
              id="review-comment"
              rows={3}
              maxLength={1200}
              disabled={submitting}
              placeholder="Share how this piece fits, feels, and wears..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-xl border border-blush/75 bg-ivory px-4 py-3 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
            />
          </div>

          <Button type="submit" size="md" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Submitting Review...</span>
              </>
            ) : (
              "Submit Review for Moderation"
            )}
          </Button>
        </form>
      ) : null}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-3xl border border-blush/40 bg-ivory/70" />
          <div className="h-36 animate-pulse rounded-3xl border border-blush/40 bg-ivory/70" />
        </div>
      ) : reviews.length === 0 ? (
        <p className="mt-6 text-sm text-charcoal/70">
          No published reviews yet for this piece. Approved customer impressions
          appear here after moderation.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={cn(
                        "h-3.5 w-3.5",
                        s <= rev.rating
                          ? "fill-caramel text-caramel"
                          : "text-blush",
                      )}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-charcoal/55">
                  {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>

              <h3 className="mt-2.5 font-serif text-xl font-semibold text-aubergine">
                {rev.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-charcoal/80">
                {rev.comment}
              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-charcoal/70">
                <span className="font-medium text-charcoal">
                  {rev.customerName}
                </span>
                {rev.isVerifiedPurchase ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sage/25 px-2.5 py-0.5 text-[10px] font-semibold text-aubergine">
                    <ShieldCheck className="h-3 w-3 text-plum" />
                    Verified Buyer
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
