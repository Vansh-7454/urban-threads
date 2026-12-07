"use client";

import { useState, type FormEvent } from "react";
import { HelpCircle, LifeBuoy, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import {
  FAQ_CATEGORIES,
  SUPPORT_TICKET_STATUSES,
  type FaqCategory,
  type SerializedFaq,
  type SerializedSupportTicket,
  type SupportTicketStatus,
} from "@/types/phase11";

interface AdminSupportClientProps {
  initialTickets: SerializedSupportTicket[];
  initialFaqs: SerializedFaq[];
}

export function AdminSupportClient({
  initialTickets,
  initialFaqs,
}: AdminSupportClientProps) {
  const [tickets, setTickets] =
    useState<SerializedSupportTicket[]>(initialTickets);
  const [faqs, setFaqs] = useState<SerializedFaq[]>(initialFaqs);
  const [tab, setTab] = useState<"tickets" | "faqs">("tickets");
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>("ALL");
  const [ticketSearch, setTicketSearch] = useState("");

  // Ticket moderation
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyStatus, setReplyStatus] =
    useState<SupportTicketStatus>("IN_PROGRESS");
  const [replyText, setReplyText] = useState("");
  const [savingTicket, setSavingTicket] = useState(false);

  // FAQ form
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [faqCategory, setFaqCategory] = useState<FaqCategory>("GENERAL");
  const [faqOrder, setFaqOrder] = useState("6");
  const [savingFaq, setSavingFaq] = useState(false);

  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSaveTicketReply(id: string) {
    if (savingTicket) return;
    setSavingTicket(true);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/support-tickets/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: replyStatus,
            adminReply: replyText.trim() || null,
          }),
        },
      );
      const json = (await res.json()) as ApiResponse<{
        ticket: SerializedSupportTicket;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not update support ticket.",
        });
        return;
      }

      setTickets((prev) =>
        prev.map((t) => (t.id === id ? json.data.ticket : t)),
      );
      setReplyingId(null);
      setBanner({
        tone: "success",
        text: `Updated ticket ${json.data.ticket.ticketNumber}.`,
      });
    } catch {
      setBanner({ tone: "error", text: "Network error updating ticket." });
    } finally {
      setSavingTicket(false);
    }
  }

  async function handleCreateFaq(e: FormEvent) {
    e.preventDefault();
    if (savingFaq) return;
    setSavingFaq(true);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/faqs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: faqQuestion.trim(),
          answer: faqAnswer.trim(),
          category: faqCategory,
          displayOrder: Number(faqOrder) || 1,
          isActive: true,
        }),
      });
      const json = (await res.json()) as ApiResponse<{ faq: SerializedFaq }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Could not create FAQ.",
        });
        return;
      }

      setFaqs((prev) => [...prev, json.data.faq]);
      setFaqQuestion("");
      setFaqAnswer("");
      setBanner({ tone: "success", text: "New FAQ entry published." });
    } catch {
      setBanner({ tone: "error", text: "Network error creating FAQ." });
    } finally {
      setSavingFaq(false);
    }
  }

  async function handleDeleteFaq(id: string) {
    const res = await fetch(`/api/admin/faqs/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    if (res.ok) {
      setFaqs((prev) => prev.filter((f) => f.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Client Concierge &amp; Knowledge Base
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Support Queue &amp; Storefront FAQs
          </h1>
        </div>

        <div className="inline-flex rounded-full border border-blush/70 bg-ivory p-1">
          <button
            type="button"
            onClick={() => setTab("tickets")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer",
              tab === "tickets"
                ? "bg-plum text-ivory"
                : "text-charcoal/75 hover:text-aubergine",
            )}
          >
            Support Tickets ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("faqs")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer",
              tab === "faqs"
                ? "bg-plum text-ivory"
                : "text-charcoal/75 hover:text-aubergine",
            )}
          >
            Manage FAQs ({faqs.length})
          </button>
        </div>
      </div>

      {banner ? (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-xs font-medium",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/20 text-aubergine"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      {tab === "tickets" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blush/55 bg-ivory p-4">
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", ...SUPPORT_TICKET_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTicketStatusFilter(st)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    ticketStatusFilter === st
                      ? "border-plum bg-plum text-ivory"
                      : "border-blush/70 bg-white text-charcoal/80 hover:border-plum",
                  )}
                >
                  {st === "ALL" ? `All (${tickets.length})` : st}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={ticketSearch}
              onChange={(e) => setTicketSearch(e.target.value)}
              placeholder="Filter ticket #, email, order #..."
              className="w-full rounded-xl border border-blush/75 bg-white px-3.5 py-2 text-xs text-charcoal sm:w-64"
            />
          </div>

          {tickets.filter((t) => {
            const matchSt =
              ticketStatusFilter === "ALL" || t.status === ticketStatusFilter;
            const q = ticketSearch.trim().toLowerCase();
            const matchQ =
              !q ||
              t.ticketNumber.toLowerCase().includes(q) ||
              t.email.toLowerCase().includes(q) ||
              t.name.toLowerCase().includes(q) ||
              t.subject.toLowerCase().includes(q) ||
              (t.orderNumber?.toLowerCase().includes(q) ?? false);
            return matchSt && matchQ;
          }).length === 0 ? (
            <div className="rounded-3xl border border-blush/60 bg-ivory p-8 text-center text-sm text-charcoal/70">
              <LifeBuoy className="mx-auto mb-2 h-6 w-6 text-plum" />
              No customer support inquiries match the current filter.
            </div>
          ) : (
            tickets
              .filter((t) => {
                const matchSt =
                  ticketStatusFilter === "ALL" || t.status === ticketStatusFilter;
                const q = ticketSearch.trim().toLowerCase();
                const matchQ =
                  !q ||
                  t.ticketNumber.toLowerCase().includes(q) ||
                  t.email.toLowerCase().includes(q) ||
                  t.name.toLowerCase().includes(q) ||
                  t.subject.toLowerCase().includes(q) ||
                  (t.orderNumber?.toLowerCase().includes(q) ?? false);
                return matchSt && matchQ;
              })
              .map((t) => {
              const isReplying = replyingId === t.id;
              return (
                <article
                  key={t.id}
                  className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-semibold text-aubergine">
                        {t.ticketNumber}
                      </span>
                      <span className="ml-2 rounded-full bg-peach px-2.5 py-0.5 text-[11px] font-medium text-plum">
                        {t.category}
                      </span>
                      <h2 className="mt-1 font-serif text-xl font-semibold text-aubergine">
                        {t.subject}
                      </h2>
                      <p className="text-xs text-charcoal/70">
                        From <strong>{t.name}</strong> ({t.email})
                        {t.orderNumber ? ` · Order ${t.orderNumber}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full border border-plum/30 bg-white px-3 py-1 text-xs font-semibold text-plum">
                      {t.status}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-charcoal/85">{t.message}</p>

                  {t.adminReply && !isReplying ? (
                    <p className="mt-3 rounded-xl border-l-2 border-plum bg-peach/30 px-3 py-2 text-xs text-aubergine">
                      <strong>Studio Response:</strong> {t.adminReply}
                    </p>
                  ) : null}

                  {isReplying ? (
                    <div className="mt-4 space-y-3 rounded-2xl border border-blush/70 bg-peach/25 p-4 text-xs">
                      <select
                        value={replyStatus}
                        onChange={(e) =>
                          setReplyStatus(e.target.value as SupportTicketStatus)
                        }
                        className="rounded-xl border border-blush/80 bg-white px-3 py-2"
                      >
                        {SUPPORT_TICKET_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write response to customer..."
                        className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                      />

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={savingTicket}
                          onClick={() => void handleSaveTicketReply(t.id)}
                        >
                          {savingTicket ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            "Save Response"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReplyingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex justify-end border-t border-blush/40 pt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setReplyingId(t.id);
                          setReplyStatus(t.status);
                          setReplyText(t.adminReply ?? "");
                        }}
                      >
                        Respond / Update Status
                      </Button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleCreateFaq(e)}
            className="space-y-4 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-aubergine">
              <HelpCircle className="h-5 w-5 text-plum" />
              Add Storefront FAQ
            </h2>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-charcoal/75 uppercase">
                Question *
              </span>
              <input
                required
                minLength={5}
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-charcoal/75 uppercase">
                Answer *
              </span>
              <textarea
                required
                minLength={8}
                rows={4}
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-charcoal/75 uppercase">
                  Category
                </span>
                <select
                  value={faqCategory}
                  onChange={(e) => setFaqCategory(e.target.value as FaqCategory)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                >
                  {FAQ_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-charcoal/75 uppercase">
                  Display Order
                </span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={faqOrder}
                  onChange={(e) => setFaqOrder(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2"
                />
              </label>
            </div>

            <Button type="submit" size="sm" disabled={savingFaq}>
              <Plus className="h-3.5 w-3.5" />
              <span>Publish FAQ</span>
            </Button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {faqs.map((faq) => (
              <article
                key={faq.id}
                className="rounded-3xl border border-blush/60 bg-ivory p-5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold tracking-[0.12em] text-plum uppercase">
                      {faq.category} · Order #{faq.displayOrder}
                    </span>
                    <h3 className="mt-0.5 font-serif text-lg font-semibold text-aubergine">
                      {faq.question}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFaq(faq.id)}
                    className="text-error hover:opacity-75 cursor-pointer"
                    aria-label="Delete FAQ"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-charcoal/80">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
