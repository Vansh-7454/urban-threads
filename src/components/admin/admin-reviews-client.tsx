"use client";

import { useCallback, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Loader2,
  MessageSquareQuote,
  RotateCcw,
  Search,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { ReviewStatus, SerializedAdminReview } from "@/types/admin";

export interface AdminReviewsListData {
  reviews: SerializedAdminReview[];
  counts: {
    all: number;
    pending: number;
    approved: number;
    rejected: number;
    hidden: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type ReviewTabFilter = "ALL" | ReviewStatus;

interface AdminReviewsClientProps {
  initialData: AdminReviewsListData;
}

export function AdminReviewsClient({ initialData }: AdminReviewsClientProps) {
  const [data, setData] = useState<AdminReviewsListData>(initialData);
  const [statusFilter, setStatusFilter] = useState<ReviewTabFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const fetchReviews = useCallback(
    async (params: {
      page: number;
      status: ReviewTabFilter;
      search: string;
    }) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(params.page));
        qs.set("limit", "20");
        qs.set("status", params.status);
        if (params.search.trim()) qs.set("search", params.search.trim());

        const res = await fetch(`/api/admin/reviews?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const json = (await res.json()) as ApiResponse<AdminReviewsListData>;
        if (res.ok && json.success) {
          setData(json.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    void fetchReviews({
      page: 1,
      status: statusFilter,
      search: searchInput,
    });
  }

  async function handleModerate(reviewId: string, status: ReviewStatus) {
    setBusyId(reviewId);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, status }),
      });
      const json = (await res.json()) as ApiResponse<{
        review: SerializedAdminReview;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not moderate review.",
        });
        return;
      }

      await fetchReviews({
        page: data.pagination.page,
        status: statusFilter,
        search: searchInput,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while moderating review.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(reviewId: string) {
    setBusyId(reviewId);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/reviews?id=${encodeURIComponent(reviewId)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const json = (await res.json()) as ApiResponse<{ deletedId: string }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Could not delete review.",
        });
        return;
      }

      setBanner({ tone: "success", text: "Review deleted permanently." });
      await fetchReviews({
        page: data.pagination.page,
        status: statusFilter,
        search: searchInput,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while deleting review.",
      });
    } finally {
      setBusyId(null);
    }
  }

  const { reviews, counts, pagination } = data;

  const tabs: Array<{ key: ReviewTabFilter; label: string; count: number }> = [
    { key: "ALL", label: "All", count: counts.all },
    { key: "PENDING", label: "Pending", count: counts.pending },
    { key: "APPROVED", label: "Approved", count: counts.approved },
    { key: "HIDDEN", label: "Hidden", count: counts.hidden },
    { key: "REJECTED", label: "Rejected", count: counts.rejected },
  ];

  return (
    <div className="space-y-7">
      <header>
        <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
          Customer Sentiment
        </span>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
          Product <span className="italic text-plum">Reviews</span>
        </h1>
        <p className="mt-1 text-sm text-charcoal/75">
          Moderate customer reviews before they appear publicly on garment
          detail pages.
        </p>
      </header>

      {banner ? (
        <div
          role="status"
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/15 text-charcoal"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      {/* Status Tabs + Search */}
      <div className="space-y-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  void fetchReviews({
                    page: 1,
                    status: tab.key,
                    search: searchInput,
                  });
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-aubergine bg-aubergine text-ivory"
                    : "border-blush/75 bg-white text-charcoal hover:border-plum",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px]",
                    active
                      ? "bg-ivory/20 text-ivory"
                      : "bg-peach text-aubergine",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search product, customer name, email, or review text..."
              className="w-full rounded-xl border border-blush/75 bg-white py-2.5 pr-3.5 pl-10 text-sm text-charcoal focus:border-plum focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setStatusFilter("ALL");
              void fetchReviews({ page: 1, status: "ALL", search: "" });
            }}
            title="Reset filters"
            className="rounded-full border border-blush/75 p-2.5 text-charcoal/70 hover:border-plum cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Review Cards */}
      {reviews.length === 0 ? (
        <EmptyState
          icon={<MessageSquareQuote className="h-5 w-5" />}
          title="No reviews in this queue"
          description="Customer reviews submitted on product pages arrive here for approval."
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isBusy = busyId === rev.id;
            return (
              <article
                key={rev.id}
                className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-xl border border-blush/50 bg-peach/40">
                      {rev.productImage ? (
                        <Image
                          src={rev.productImage}
                          alt={rev.productName}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <Link
                        href={`/product/${rev.productSlug}`}
                        target="_blank"
                        className="font-serif text-lg font-semibold text-aubergine hover:text-plum"
                      >
                        {rev.productName}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-charcoal/70">
                        <span className="font-medium text-charcoal">
                          {rev.customerName}
                        </span>
                        <span>({rev.customerEmail})</span>
                        {rev.isVerifiedPurchase ? (
                          <span className="rounded-full bg-sage/30 px-2 py-0.5 text-[10px] font-semibold text-charcoal">
                            Verified Purchase
                          </span>
                        ) : null}
                        <span>
                          ·{" "}
                          {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold",
                      rev.status === "APPROVED"
                        ? "bg-sage/30 text-charcoal"
                        : rev.status === "PENDING"
                          ? "bg-caramel/20 text-caramel"
                          : rev.status === "HIDDEN"
                            ? "bg-charcoal/10 text-charcoal/65"
                            : "bg-error/15 text-error",
                    )}
                  >
                    {rev.status}
                  </span>
                </div>

                <div className="mt-4 rounded-2xl border border-blush/40 bg-white p-4">
                  <div className="flex items-center gap-1 text-caramel">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          "h-4 w-4",
                          i < rev.rating ? "fill-caramel" : "text-blush",
                        )}
                      />
                    ))}
                  </div>
                  <h3 className="mt-1.5 font-semibold text-aubergine">
                    {rev.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-charcoal/85">
                    {rev.comment}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  {rev.status !== "APPROVED" ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleModerate(rev.id, "APPROVED")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </Button>
                  ) : null}
                  {rev.status !== "HIDDEN" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleModerate(rev.id, "HIDDEN")}
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Hide</span>
                    </Button>
                  ) : null}
                  {rev.status !== "REJECTED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleModerate(rev.id, "REJECTED")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void handleDelete(rev.id)}
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Delete</span>
                  </Button>
                </div>
              </article>
            );
          })}

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-blush/50 bg-ivory px-5 py-3 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchReviews({
                      page: pagination.page - 1,
                      status: statusFilter,
                      search: searchInput,
                    })
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    pagination.page >= pagination.totalPages || loading
                  }
                  onClick={() =>
                    void fetchReviews({
                      page: pagination.page + 1,
                      status: statusFilter,
                      search: searchInput,
                    })
                  }
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
