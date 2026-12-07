import type { Metadata } from "next";
import { AdminSupportClient } from "@/components/admin/admin-support-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import {
  listAdminFaqs,
  listAdminSupportTickets,
} from "@/lib/services/support";
import type {
  SerializedFaq,
  SerializedSupportTicket,
} from "@/types/phase11";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Support & FAQs",
  description: "Respond to customer support tickets and manage storefront FAQs.",
};

export default async function AdminSupportPage() {
  await requireAdminAuth("/admin/support");

  let tickets: SerializedSupportTicket[] = [];
  let faqs: SerializedFaq[] = [];
  if (isMongoConfigured()) {
    try {
      const [ticketRes, faqList] = await Promise.all([
        listAdminSupportTickets({ page: 1, limit: 30 }),
        listAdminFaqs(),
      ]);
      tickets = ticketRes.tickets;
      faqs = faqList;
    } catch (error) {
      console.error("[Admin Support] Initial load error:", error);
    }
  }

  return (
    <AdminSupportClient initialTickets={tickets} initialFaqs={faqs} />
  );
}
