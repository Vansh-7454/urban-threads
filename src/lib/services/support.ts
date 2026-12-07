import "server-only";
import crypto from "node:crypto";
import { MongoServerError, ObjectId, type Filter } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import {
  getAppUrl,
  getConfiguredAdminAlertEmail,
  isMongoConfigured,
} from "@/config/env";
import { ensurePhase11Indexes } from "@/lib/db/indexes";
import { sendAndRecordEmail } from "@/lib/email/provider";
import { buildAdminAlertEmailTemplate } from "@/lib/email/templates/admin-alert";
import { buildSupportTicketEmailTemplate } from "@/lib/email/templates/support-ticket";
import { getCollection } from "@/lib/mongodb";
import { emitCustomerNotification } from "@/lib/notifications/customer-notifications";
import { emitAdminNotification } from "@/lib/services/admin-notifications";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { ServiceError } from "@/lib/services/errors";
import type { OrderDocument } from "@/types/order";
import {
  formatZodErrors,
  objectIdSchema,
  sanitizeNoSqlPayload,
} from "@/lib/validation";
import {
  adminUpdateSupportTicketSchema,
  createSupportTicketSchema,
  faqInputSchema,
  updateFaqSchema,
} from "@/lib/validators/phase11";
import type { PublicUser } from "@/types/auth";
import {
  serializeFaq,
  serializeSupportTicket,
  type FaqDocument,
  type SerializedFaq,
  type SerializedSupportTicket,
  type SupportTicketDocument,
  type SupportTicketStatus,
} from "@/types/phase11";

const DEFAULT_STORE_FAQS: Array<
  Pick<FaqDocument, "question" | "answer" | "category" | "displayOrder" | "isActive">
> = [
  {
    question: "How long does shipping take across India?",
    answer:
      "Orders placed before 2:00 PM IST are dispatched from our Mumbai studio within 24–48 business hours. Metro deliveries take 2–4 business days and rest-of-India deliveries take 4–7 business days.",
    category: "SHIPPING",
    displayOrder: 1,
    isActive: true,
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "We currently accept Cash on Delivery (COD) across India. You pay only when your garment parcel arrives at your doorstep.",
    category: "ORDERS",
    displayOrder: 2,
    isActive: true,
  },
  {
    question: "What is your 14-day return and replacement policy?",
    answer:
      "Unworn garments with original tags and packaging can be submitted for a return or size replacement within 14 days of delivery directly from your Order Detail page. Approved COD returns are refunded manually via UPI or bank transfer once our studio inspects the returned garment.",
    category: "RETURNS",
    displayOrder: 3,
    isActive: true,
  },
  {
    question: "How do Urban Threads Loyalty Points work?",
    answer:
      "You earn 1 reward point for every ₹100 of delivered merchandise value. Once you reach 50 points, you can apply up to 20% of your bag subtotal as an instant ₹1-per-point discount at checkout.",
    category: "LOYALTY",
    displayOrder: 4,
    isActive: true,
  },
  {
    question: "How should I choose my garment size?",
    answer:
      "Each product page includes tailored fit notes and garment measurements. Our oversized tees and hoodies feature a relaxed drape; choose your regular size for the intended studio silhouette or size down for a closer fit.",
    category: "SIZING",
    displayOrder: 5,
    isActive: true,
  },
];

async function ensureDefaultFaqsSeeded(): Promise<void> {
  if (!isMongoConfigured()) return;
  await ensurePhase11Indexes();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const existingCount = await col.estimatedDocumentCount();
  if (existingCount > 0) return;

  const now = new Date();
  await col.insertMany(
    DEFAULT_STORE_FAQS.map((item) => ({
      _id: new ObjectId(),
      question: item.question,
      answer: item.answer,
      category: item.category,
      displayOrder: item.displayOrder,
      isActive: item.isActive,
      createdAt: now,
      updatedAt: now,
    })),
  );
}

export async function listPublicFaqs(): Promise<SerializedFaq[]> {
  if (!isMongoConfigured()) return [];
  await ensureDefaultFaqsSeeded();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const docs = await col
    .find({ isActive: true })
    .sort({ displayOrder: 1, createdAt: 1 })
    .toArray();
  return docs.map(serializeFaq);
}

export async function listAdminFaqs(): Promise<SerializedFaq[]> {
  if (!isMongoConfigured()) return [];
  await ensureDefaultFaqsSeeded();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const docs = await col
    .find({})
    .sort({ displayOrder: 1, createdAt: -1 })
    .toArray();
  return docs.map(serializeFaq);
}

export async function createAdminFaq(
  rawInput: unknown,
): Promise<SerializedFaq> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "FAQ management requires MongoDB configuration.",
      503,
    );
  }
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = faqInputSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid FAQ payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const now = new Date();
  const doc: FaqDocument = {
    _id: new ObjectId(),
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
  };
  await col.insertOne(doc);
  return serializeFaq(doc);
}

export async function updateAdminFaq(
  rawId: string,
  rawInput: unknown,
): Promise<SerializedFaq> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "FAQ management requires MongoDB configuration.",
      503,
    );
  }
  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid FAQ ID.", 400);
  }
  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = updateFaqSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid FAQ update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(idCheck.data) },
    { $set: { ...parsed.data, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ServiceError("NOT_FOUND", "FAQ not found.", 404);
  }
  return serializeFaq(updated);
}

export async function deleteAdminFaq(rawId: string): Promise<void> {
  if (!isMongoConfigured()) return;
  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid FAQ ID.", 400);
  }
  await ensurePhase11Indexes();
  const col = await getCollection<FaqDocument>(COLLECTIONS.FAQS);
  const res = await col.deleteOne({ _id: new ObjectId(idCheck.data) });
  if (res.deletedCount === 0) {
    throw new ServiceError("NOT_FOUND", "FAQ not found.", 404);
  }
}

function generateTicketNumber(now: Date): string {
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SUP-${y}${m}${d}-${rand}`;
}

export async function createSupportTicket(
  authenticatedUser: PublicUser,
  rawInput: unknown,
): Promise<SerializedSupportTicket> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Support ticket submission requires MongoDB configuration.",
      503,
    );
  }

  if (!ObjectId.isValid(authenticatedUser.id)) {
    throw new ServiceError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = createSupportTicketSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid support inquiry details.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const userId = new ObjectId(authenticatedUser.id);
  const data = parsed.data;

  // Verify order ownership if customer attaches an order number
  if (data.orderNumber && authenticatedUser.role !== "admin") {
    const ordersCol = await getCollection<OrderDocument>(COLLECTIONS.ORDERS);
    const ownedOrder = await ordersCol.findOne(
      { orderNumber: data.orderNumber, userId },
      { projection: { _id: 1 } },
    );
    if (!ownedOrder) {
      throw new ServiceError(
        "FORBIDDEN",
        "The referenced order number does not belong to your account.",
        403,
      );
    }
  }

  const col = await getCollection<SupportTicketDocument>(
    COLLECTIONS.SUPPORT_TICKETS,
  );
  const now = new Date();

  let createdDoc: SupportTicketDocument | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ticketNumber = generateTicketNumber(now);
    const candidate: SupportTicketDocument = {
      _id: new ObjectId(),
      ticketNumber,
      userId,
      name: data.name,
      email: authenticatedUser.email.toLowerCase(),
      orderNumber: data.orderNumber,
      category: data.category,
      subject: data.subject,
      message: data.message,
      status: "OPEN",
      adminReply: null,
      repliedBy: null,
      repliedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await col.insertOne(candidate);
      createdDoc = candidate;
      break;
    } catch (err) {
      if (err instanceof MongoServerError && err.code === 11000 && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  if (!createdDoc) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Failed to submit support ticket. Please try again.",
      500,
    );
  }

  void emitAdminNotification({
    type: "SUPPORT_TICKET",
    title: `Support Inquiry ${createdDoc.ticketNumber}`,
    message: `${createdDoc.name} submitted "${createdDoc.subject}".`,
    href: "/admin/support",
    dedupeKey: `admin-support-ticket:${createdDoc.ticketNumber}`,
  });

  const appUrl = getAppUrl();
  const customerTpl = buildSupportTicketEmailTemplate({
    customerName: createdDoc.name,
    ticketNumber: createdDoc.ticketNumber,
    category: createdDoc.category,
    subject: createdDoc.subject,
    status: createdDoc.status,
    orderNumber: createdDoc.orderNumber,
    customerMessage: createdDoc.message,
    adminReply: null,
    isReplyUpdate: false,
    supportUrl: `${appUrl}/support`,
  });

  void sendAndRecordEmail({
    dedupeKey: `email:support_created:${createdDoc.ticketNumber}`,
    template: "support-ticket",
    category: "transactional",
    to: createdDoc.email,
    subject: customerTpl.subject,
    html: customerTpl.html,
    text: customerTpl.text,
    userIdHex: authenticatedUser.id,
    orderNumber: createdDoc.orderNumber,
  });

  void (async () => {
    try {
      const settings = await getStoreSettings();
      const adminRecipient =
        getConfiguredAdminAlertEmail() ?? settings.contactEmail;
      if (!adminRecipient) return;
      const alertTpl = buildAdminAlertEmailTemplate({
        alertCategory: "Customer Support Ticket",
        title: `New Ticket ${createdDoc.ticketNumber}: ${createdDoc.subject}`,
        message: `${createdDoc.name} (${createdDoc.email}) opened a ${createdDoc.category} support ticket.`,
        details: [
          { label: "Ticket", value: createdDoc.ticketNumber },
          { label: "Category", value: createdDoc.category },
          ...(createdDoc.orderNumber
            ? [{ label: "Order", value: createdDoc.orderNumber }]
            : []),
        ],
        actionLabel: "Respond in Support Queue",
        actionUrl: `${appUrl}/admin/support`,
      });
      await sendAndRecordEmail({
        dedupeKey: `email:admin_support_created:${createdDoc.ticketNumber}`,
        template: "admin-alert",
        category: "admin_alert",
        to: adminRecipient,
        subject: alertTpl.subject,
        html: alertTpl.html,
        text: alertTpl.text,
        orderNumber: createdDoc.orderNumber,
      });
    } catch {
      // Ignore background admin support alert error
    }
  })();

  return serializeSupportTicket(createdDoc);
}

export async function listCustomerSupportTickets(
  userIdHex: string,
): Promise<SerializedSupportTicket[]> {
  if (!isMongoConfigured() || !ObjectId.isValid(userIdHex)) return [];
  await ensurePhase11Indexes();
  const col = await getCollection<SupportTicketDocument>(
    COLLECTIONS.SUPPORT_TICKETS,
  );
  const docs = await col
    .find({ userId: new ObjectId(userIdHex) })
    .sort({ createdAt: -1 })
    .limit(30)
    .toArray();
  return docs.map(serializeSupportTicket);
}

export async function listAdminSupportTickets(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  tickets: SerializedSupportTicket[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(50, Math.max(1, params?.limit ?? 20));
  if (!isMongoConfigured()) {
    return { tickets: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  await ensurePhase11Indexes();
  const col = await getCollection<SupportTicketDocument>(
    COLLECTIONS.SUPPORT_TICKETS,
  );
  const filter: Filter<SupportTicketDocument> = {};
  if (params?.status && params.status !== "ALL") {
    filter.status = params.status as SupportTicketStatus;
  }

  const total = await col.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);

  const docs = await col
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((safePage - 1) * limit)
    .limit(limit)
    .toArray();

  return {
    tickets: docs.map(serializeSupportTicket),
    pagination: { page: safePage, limit, total, totalPages },
  };
}

export async function adminReplySupportTicket(
  adminUser: PublicUser,
  rawId: string,
  rawInput: unknown,
): Promise<SerializedSupportTicket> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Support ticket updates require MongoDB configuration.",
      503,
    );
  }

  const idCheck = objectIdSchema.safeParse(rawId);
  if (!idCheck.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid ticket ID.", 400);
  }

  const sanitized = sanitizeNoSqlPayload(rawInput);
  const parsed = adminUpdateSupportTicketSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid support update payload.",
      400,
      formatZodErrors(parsed.error),
    );
  }

  await ensurePhase11Indexes();
  const col = await getCollection<SupportTicketDocument>(
    COLLECTIONS.SUPPORT_TICKETS,
  );
  const existing = await col.findOne({ _id: new ObjectId(idCheck.data) });
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Support ticket not found.", 404);
  }

  const now = new Date();
  const data = parsed.data;
  const updated = await col.findOneAndUpdate(
    { _id: existing._id },
    {
      $set: {
        status: data.status,
        adminReply:
          data.adminReply !== undefined ? data.adminReply : existing.adminReply,
        repliedBy: data.adminReply ? adminUser.fullName : existing.repliedBy,
        repliedAt: data.adminReply ? now : existing.repliedAt,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ServiceError("NOT_FOUND", "Support ticket not found.", 404);
  }

  if (updated.userId) {
    void emitCustomerNotification({
      userIdHex: updated.userId.toHexString(),
      type: "ORDER_STATUS",
      title: `Support Ticket ${updated.ticketNumber} Updated`,
      message: updated.adminReply
        ? `Studio response: ${updated.adminReply.slice(0, 120)}`
        : `Ticket status changed to ${updated.status}.`,
      href: "/support",
      orderNumber: updated.orderNumber,
      dedupeKey: `customer-support:${updated.ticketNumber}:${updated.updatedAt.getTime()}`,
    });
  }

  const appUrl = getAppUrl();
  const replyTpl = buildSupportTicketEmailTemplate({
    customerName: updated.name,
    ticketNumber: updated.ticketNumber,
    category: updated.category,
    subject: updated.subject,
    status: updated.status,
    orderNumber: updated.orderNumber,
    customerMessage: updated.message,
    adminReply: updated.adminReply,
    isReplyUpdate: true,
    supportUrl: `${appUrl}/support`,
  });

  void sendAndRecordEmail({
    dedupeKey: `email:support_reply:${updated.ticketNumber}:${updated.updatedAt.getTime()}`,
    template: "support-ticket",
    category: "transactional",
    to: updated.email,
    subject: replyTpl.subject,
    html: replyTpl.html,
    text: replyTpl.text,
    userIdHex: updated.userId ? updated.userId.toHexString() : null,
    orderNumber: updated.orderNumber,
  });

  return serializeSupportTicket(updated);
}
