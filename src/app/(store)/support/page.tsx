import type { Metadata } from "next";
import { SupportClient } from "@/components/support/support-client";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/services/admin-settings";
import {
  listCustomerSupportTickets,
  listPublicFaqs,
} from "@/lib/services/support";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Help Center & Support",
  description:
    "Browse Urban Threads FAQs on shipping, Cash on Delivery, sizing, returns, loyalty rewards, or contact our client care desk.",
};

export default async function SupportPage() {
  const user = await getCurrentUser();
  const [faqs, settings, tickets] = await Promise.all([
    listPublicFaqs(),
    getStoreSettings(),
    user ? listCustomerSupportTickets(user.id) : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Breadcrumbs items={[{ label: "Help Center & Support" }]} />

      <header className="mb-8 rounded-3xl bg-gradient-to-r from-[#2399DC] via-[#1B86C9] to-[#1677BB] p-6 text-white shadow-sm sm:mb-10 sm:p-8">
        <span className="inline-block rounded-full bg-[#FFD52E] px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#242424] uppercase">
          Client Care
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-white sm:text-5xl">
          How Can We <span className="font-script text-[#FFD52E]">Assist You</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#E8F5FC]">
          Answers on pan-India shipping, garment sizing, 7-day returns, loyalty
          rewards, and direct studio support tickets.
        </p>
      </header>

      <SupportClient
        initialFaqs={faqs}
        initialTickets={tickets}
        user={user}
        settings={settings}
      />
    </div>
  );
}
