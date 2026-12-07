"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedStoreSettings } from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import {
  FAQ_CATEGORIES,
  type SerializedFaq,
  type SerializedSupportTicket,
} from "@/types/phase11";

interface SupportClientProps {
  initialFaqs: SerializedFaq[];
  initialTickets: SerializedSupportTicket[];
  user: PublicUser | null;
  settings: SerializedStoreSettings;
}

export function SupportClient({
  initialFaqs,
  initialTickets,
  user,
  settings,
}: SupportClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    initialFaqs[0]?.id ?? null,
  );

  const [tickets, setTickets] =
    useState<SerializedSupportTicket[]>(initialTickets);
  const [name, setName] = useState(user?.fullName ?? "");
  const email = user?.email ?? "";
  const [orderNumber, setOrderNumber] = useState("");
  const [category, setCategory] = useState("Order Issues");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const filteredFaqs = initialFaqs.filter((faq) => {
    const matchesCategory =
      selectedCategory === "ALL" || faq.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      faq.question.toLowerCase().includes(q) ||
      faq.answer.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          orderNumber: orderNumber.trim() || null,
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const json = (await res.json()) as ApiResponse<{
        ticket: SerializedSupportTicket;
      }>;
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not submit your inquiry.",
        });
        return;
      }

      setTickets((prev) => [json.data.ticket, ...prev]);
      setSubject("");
      setMessage("");
      setOrderNumber("");
      setFeedback({
        tone: "success",
        text: `Inquiry ${json.data.ticket.ticketNumber} received. Our studio client care team will respond shortly.`,
      });
    } catch {
      setFeedback({
        tone: "error",
        text: "Unable to reach the server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-12">
      {/* Studio Contact Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <Mail className="h-5 w-5 text-plum" />
          <p className="mt-3 text-xs font-semibold tracking-[0.12em] text-plum uppercase">
            Email Studio Care
          </p>
          <p className="mt-1 text-sm font-medium text-aubergine">
            {settings.contactEmail}
          </p>
        </div>
        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <Phone className="h-5 w-5 text-plum" />
          <p className="mt-3 text-xs font-semibold tracking-[0.12em] text-plum uppercase">
            Client Concierge
          </p>
          <p className="mt-1 text-sm font-medium text-aubergine">
            {settings.contactPhone}
          </p>
        </div>
        <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <MapPin className="h-5 w-5 text-plum" />
          <p className="mt-3 text-xs font-semibold tracking-[0.12em] text-plum uppercase">
            Flagship Studio
          </p>
          <p className="mt-1 text-xs leading-relaxed text-charcoal/80">
            {settings.storeAddress}
          </p>
        </div>
      </div>

      {/* Main Split: FAQs + Contact Form */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: FAQs */}
        <section className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
                <HelpCircle className="h-3.5 w-3.5" />
                Knowledge Base
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
                Frequently Asked Questions
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search delivery, sizing, returns, loyalty points..."
                className="w-full rounded-2xl border border-blush/75 bg-ivory py-2.5 pr-4 pl-10 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(["ALL", ...FAQ_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    selectedCategory === cat
                      ? "border-plum bg-plum text-ivory"
                      : "border-blush/70 bg-ivory text-charcoal/80 hover:border-plum",
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {filteredFaqs.length === 0 ? (
              <p className="rounded-2xl border border-blush/60 bg-ivory p-6 text-sm text-charcoal/70">
                No matching FAQ entries found. Send us a direct message using the form.
              </p>
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-2xl border border-blush/60 bg-ivory shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                    >
                      <div>
                        <span className="text-[10px] font-semibold tracking-[0.14em] text-plum uppercase">
                          {faq.category}
                        </span>
                        <h3 className="mt-0.5 font-serif text-xl font-medium text-aubergine">
                          {faq.question}
                        </h3>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-plum" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-plum" />
                      )}
                    </button>
                    {isOpen ? (
                      <div className="border-t border-blush/40 px-5 py-4 text-sm leading-relaxed text-charcoal/80">
                        {faq.answer}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Support Ticket Submission */}
        <section className="lg:col-span-5">
          <div className="rounded-3xl border border-blush/65 bg-ivory p-6 shadow-2xs sm:p-8">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-plum uppercase">
              <MessageSquare className="h-3.5 w-3.5" />
              Direct Studio Desk
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
              Write to Client Care
            </h2>
            <p className="mt-1 text-xs text-charcoal/70">
              Need help with an order, delivery tracking, returns, refunds, or sizing? Submit a tracked ticket below.
            </p>

            {!user ? (
              <div className="mt-5 rounded-2xl border border-blush/70 bg-peach/35 p-5 text-center space-y-3">
                <p className="text-sm font-medium text-aubergine">
                  Sign in to submit &amp; track support tickets
                </p>
                <p className="text-xs leading-relaxed text-charcoal/75">
                  Signing in links your support inquiry securely to your URBAN THREADS orders so our client care desk can assist faster.
                </p>
                <Link
                  href="/login?next=/support"
                  className="inline-flex items-center justify-center rounded-full bg-plum px-5 py-2.5 text-xs font-semibold text-ivory transition-colors hover:bg-aubergine"
                >
                  Sign In to Submit Ticket
                </Link>
              </div>
            ) : (
              <>
                {feedback ? (
                  <div
                    role="status"
                    className={cn(
                      "mt-4 flex items-start gap-2 rounded-2xl border p-3.5 text-xs",
                      feedback.tone === "success"
                        ? "border-sage/60 bg-sage/20 text-aubergine"
                        : "border-error/35 bg-error/10 text-error",
                    )}
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{feedback.text}</span>
                  </div>
                ) : null}

                <form
                  onSubmit={(e) => void handleSubmitTicket(e)}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal/80">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2 text-sm text-charcoal focus:border-plum focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal/80">
                      Account Email Address
                    </label>
                    <input
                      type="email"
                      required
                      readOnly
                      value={email}
                      className="w-full rounded-xl border border-blush/60 bg-peach/30 px-3.5 py-2 text-sm text-charcoal/75 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-charcoal/80">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl border border-blush/75 bg-ivory px-3 py-2 text-xs text-charcoal focus:border-plum focus:outline-none"
                      >
                        <option value="Order Issues">Order Issues</option>
                        <option value="Delivery & Tracking">
                          Delivery &amp; Tracking
                        </option>
                        <option value="Returns">Returns</option>
                        <option value="Refunds">Refunds</option>
                        <option value="Product & Sizing Query">
                          Product &amp; Sizing Query
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-charcoal/80">
                        Order # (optional)
                      </label>
                      <input
                        type="text"
                        value={orderNumber}
                        onChange={(e) =>
                          setOrderNumber(e.target.value.toUpperCase())
                        }
                        placeholder="UT-YYYYMMDD-..."
                        className="w-full rounded-xl border border-blush/75 bg-ivory px-3 py-2 font-mono text-xs text-charcoal uppercase focus:border-plum focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal/80">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={140}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="How can our studio assist?"
                      className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2 text-sm text-charcoal focus:border-plum focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal/80">
                      Message
                    </label>
                    <textarea
                      required
                      minLength={10}
                      maxLength={2000}
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share garment details, delivery pincode, or questions..."
                      className="w-full rounded-xl border border-blush/75 bg-ivory px-3.5 py-2 text-sm text-charcoal focus:border-plum focus:outline-none"
                    />
                  </div>

                  <Button type="submit" fullWidth disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sending Inquiry...</span>
                      </>
                    ) : (
                      <span>Submit Support Inquiry</span>
                    )}
                  </Button>
                </form>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Signed-in Customer's Support Ticket History */}
      {tickets.length > 0 ? (
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Your Support Inquiries
          </h2>
          <div className="mt-4 space-y-3">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-2xl border border-blush/55 bg-peach/25 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-aubergine">
                    {ticket.ticketNumber} · {ticket.subject}
                  </span>
                  <span className="rounded-full bg-ivory px-2.5 py-0.5 font-semibold text-plum">
                    {ticket.status}
                  </span>
                </div>
                <p className="mt-1.5 text-charcoal/80">{ticket.message}</p>
                {ticket.adminReply ? (
                  <p className="mt-2 rounded-xl border-l-2 border-plum bg-ivory px-3 py-2 text-aubergine">
                    <strong>Studio Reply:</strong> {ticket.adminReply}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
