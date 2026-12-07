import "server-only";
import { getAppUrl, getConfiguredAdminAlertEmail } from "@/config/env";
import { sendAndRecordEmail, type SendEmailOutcome } from "@/lib/email/provider";
import { buildAdminAlertEmailTemplate } from "@/lib/email/templates/admin-alert";
import { buildOrderCancelledEmailTemplate } from "@/lib/email/templates/order-cancelled";
import { buildOrderConfirmationEmailTemplate } from "@/lib/email/templates/order-confirmation";
import { buildOrderDeliveredEmailTemplate } from "@/lib/email/templates/order-delivered";
import { buildOrderShippedEmailTemplate } from "@/lib/email/templates/order-shipped";
import { buildOrderStatusEmailTemplate } from "@/lib/email/templates/order-status";
import { buildPasswordResetEmailTemplate } from "@/lib/email/templates/password-reset";
import { buildWelcomeEmailTemplate } from "@/lib/email/templates/welcome";
import { emitCustomerNotification } from "@/lib/notifications/customer-notifications";
import { emitAdminNotification } from "@/lib/services/admin-notifications";
import { getStoreSettings } from "@/lib/services/admin-settings";
import { emailSchema } from "@/lib/validation";
import type { SerializedInventoryLog } from "@/types/admin";
import type { PublicUser } from "@/types/auth";
import {
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type SerializedAdminOrder,
  type SerializedCustomerOrder,
} from "@/types/order";

function formatINRText(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

async function resolveAdminAlertRecipient(): Promise<string | null> {
  const envEmail = getConfiguredAdminAlertEmail();
  if (envEmail && emailSchema.safeParse(envEmail).success) {
    return envEmail;
  }

  try {
    const settings = await getStoreSettings();
    if (
      settings.contactEmail &&
      emailSchema.safeParse(settings.contactEmail).success
    ) {
      return settings.contactEmail;
    }
  } catch {
    // Fallback to null if store settings cannot be read
  }

  return null;
}

async function sendAdminAlertEmailSafe(params: {
  dedupeKey: string;
  alertCategory: string;
  title: string;
  message: string;
  details: Array<{ label: string; value: string }>;
  actionLabel: string;
  actionUrl: string;
  orderNumber?: string | null;
}): Promise<void> {
  try {
    const adminEmail = await resolveAdminAlertRecipient();
    if (!adminEmail) return;

    const rendered = buildAdminAlertEmailTemplate({
      alertCategory: params.alertCategory,
      title: params.title,
      message: params.message,
      details: params.details,
      actionLabel: params.actionLabel,
      actionUrl: params.actionUrl,
    });

    await sendAndRecordEmail({
      dedupeKey: params.dedupeKey,
      template: "admin-alert",
      category: "admin_alert",
      to: adminEmail,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      orderNumber: params.orderNumber ?? null,
    });
  } catch (error) {
    console.error("[Notifications] Admin alert email error:", error);
  }
}

/**
 * Dispatches welcome email + customer welcome alert + admin new-customer alert.
 */
export async function notifyCustomerRegistered(user: PublicUser): Promise<void> {
  const appUrl = getAppUrl();
  const tpl = buildWelcomeEmailTemplate({
    customerName: user.firstName || user.fullName,
    shopUrl: `${appUrl}/shop`,
    accountUrl: `${appUrl}/account`,
    preferencesUrl: `${appUrl}/account/notifications`,
  });

  await Promise.allSettled([
    emitCustomerNotification({
      userIdHex: user.id,
      type: "WELCOME",
      title: "Welcome to URBAN THREADS",
      message:
        "Your showroom account is ready. Track orders, save addresses, and manage alerts here.",
      href: "/account/notifications",
      dedupeKey: `welcome:${user.id}`,
    }),
    emitAdminNotification({
      type: "NEW_CUSTOMER",
      title: "New Customer Registered",
      message: `${user.fullName} (${user.email}) created a showroom account.`,
      href: `/admin/customers/${user.id}`,
      dedupeKey: `user_registered:${user.id}`,
    }),
    sendAndRecordEmail({
      dedupeKey: `email:welcome:${user.id}`,
      template: "welcome",
      category: "transactional",
      to: user.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      userIdHex: user.id,
    }),
  ]);
}

/**
 * Sends a password reset email containing a single-use token link. Returns the
 * honest provider outcome without claiming success when unconfigured or failed.
 */
export async function notifyPasswordResetRequested(params: {
  userIdHex: string;
  customerName: string;
  email: string;
  rawToken: string;
  dedupeSuffix: string;
  expiresMinutes: number;
}): Promise<SendEmailOutcome> {
  const appUrl = getAppUrl();
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(params.rawToken)}`;

  const tpl = buildPasswordResetEmailTemplate({
    customerName: params.customerName,
    resetUrl,
    expiresMinutes: params.expiresMinutes,
  });

  return sendAndRecordEmail({
    dedupeKey: `email:password_reset:${params.userIdHex}:${params.dedupeSuffix}`,
    template: "password-reset",
    category: "transactional",
    to: params.email,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    userIdHex: params.userIdHex,
  });
}

/**
 * Dispatches order confirmation to the customer and new-order alert to admin.
 */
export async function notifyOrderPlaced(params: {
  order: SerializedCustomerOrder;
  user: PublicUser;
}): Promise<void> {
  const appUrl = getAppUrl();
  const orderUrl = `${appUrl}/account/orders/${encodeURIComponent(params.order.orderNumber)}`;
  const adminOrderUrl = `${appUrl}/admin/orders/${encodeURIComponent(params.order.orderNumber)}`;

  const confirmationTpl = buildOrderConfirmationEmailTemplate({
    customerName: params.user.fullName,
    orderNumber: params.order.orderNumber,
    items: params.order.items,
    subtotal: params.order.subtotal,
    discount: params.order.discount,
    shippingCharge: params.order.shippingCharge,
    totalAmount: params.order.totalAmount,
    paymentMethod: params.order.paymentMethod,
    shippingAddress: params.order.shippingAddressSnapshot,
    orderUrl,
  });

  await Promise.allSettled([
    emitCustomerNotification({
      userIdHex: params.user.id,
      type: "ORDER_CONFIRMED",
      title: `Order ${params.order.orderNumber} Confirmed`,
      message: `We received your Cash on Delivery order for ${params.order.itemCount} ${params.order.itemCount === 1 ? "piece" : "pieces"} (${formatINRText(params.order.totalAmount)}).`,
      href: `/account/orders/${encodeURIComponent(params.order.orderNumber)}`,
      orderNumber: params.order.orderNumber,
      dedupeKey: `order_confirmed:${params.order.orderNumber}`,
    }),
    sendAndRecordEmail({
      dedupeKey: `email:order_confirmation:${params.order.orderNumber}`,
      template: "order-confirmation",
      category: "transactional",
      to: params.user.email,
      subject: confirmationTpl.subject,
      html: confirmationTpl.html,
      text: confirmationTpl.text,
      userIdHex: params.user.id,
      orderNumber: params.order.orderNumber,
    }),
    emitAdminNotification({
      type: "NEW_ORDER",
      title: `New COD Order ${params.order.orderNumber}`,
      message: `${params.user.fullName} placed an order worth ${formatINRText(params.order.totalAmount)}.`,
      href: `/admin/orders/${params.order.orderNumber}`,
      dedupeKey: `order_placed:${params.order.orderNumber}`,
    }),
    sendAdminAlertEmailSafe({
      dedupeKey: `email:admin_new_order:${params.order.orderNumber}`,
      alertCategory: "New Order",
      title: `New COD Order ${params.order.orderNumber}`,
      message: `${params.user.fullName} placed a new Cash on Delivery order.`,
      details: [
        { label: "Order Number", value: params.order.orderNumber },
        { label: "Customer", value: params.user.fullName },
        { label: "Items", value: String(params.order.itemCount) },
        {
          label: "Order Total",
          value: formatINRText(params.order.totalAmount),
        },
        {
          label: "Delivery City",
          value: `${params.order.shippingAddressSnapshot.city}, ${params.order.shippingAddressSnapshot.state}`,
        },
      ],
      actionLabel: "Manage Order in Admin",
      actionUrl: adminOrderUrl,
      orderNumber: params.order.orderNumber,
    }),
  ]);
}

/**
 * Dispatches status, shipment, or delivery updates to the customer (in-app +
 * branded transactional email) and records key milestone alerts for admins.
 */
export async function notifyOrderStatusChanged(params: {
  order: SerializedAdminOrder;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  note: string | null;
  updatedByName: string;
}): Promise<void> {
  if (params.previousStatus === params.newStatus) return;

  const appUrl = getAppUrl();
  const orderUrl = `${appUrl}/account/orders/${encodeURIComponent(params.order.orderNumber)}`;
  const statusLabel = ORDER_STATUS_LABELS[params.newStatus];

  let notifType:
    | "ORDER_STATUS"
    | "ORDER_SHIPPED"
    | "ORDER_DELIVERED" = "ORDER_STATUS";
  let templateName: "order-status" | "order-shipped" | "order-delivered" =
    "order-status";
  let title = `Order ${params.order.orderNumber}: ${statusLabel}`;
  let message = `Your order status is now ${statusLabel}.${params.note ? ` ${params.note}` : ""}`;

  let rendered = buildOrderStatusEmailTemplate({
    customerName: params.order.customerSnapshot.fullName,
    orderNumber: params.order.orderNumber,
    newStatus: params.newStatus,
    totalAmount: params.order.totalAmount,
    note: params.note,
    orderUrl,
  });

  if (params.newStatus === "SHIPPED") {
    notifType = "ORDER_SHIPPED";
    templateName = "order-shipped";
    title = `Order ${params.order.orderNumber} Shipped`;
    message = params.order.shippingInfo.courierName
      ? `Dispatched via ${params.order.shippingInfo.courierName}${params.order.shippingInfo.trackingNumber ? ` (#${params.order.shippingInfo.trackingNumber})` : ""}.`
      : `Your order ${params.order.orderNumber} has shipped and is on its way.`;
    rendered = buildOrderShippedEmailTemplate({
      customerName: params.order.customerSnapshot.fullName,
      orderNumber: params.order.orderNumber,
      totalAmount: params.order.totalAmount,
      courierName: params.order.shippingInfo.courierName,
      trackingNumber: params.order.shippingInfo.trackingNumber,
      trackingUrl: params.order.shippingInfo.trackingUrl,
      estimatedDeliveryDate: params.order.shippingInfo.estimatedDeliveryDate,
      orderUrl,
    });
  } else if (params.newStatus === "DELIVERED") {
    notifType = "ORDER_DELIVERED";
    templateName = "order-delivered";
    title = `Order ${params.order.orderNumber} Delivered`;
    message = `Your order ${params.order.orderNumber} has been delivered. Thank you for choosing URBAN THREADS.`;
    rendered = buildOrderDeliveredEmailTemplate({
      customerName: params.order.customerSnapshot.fullName,
      orderNumber: params.order.orderNumber,
      totalAmount: params.order.totalAmount,
      paymentMethod: params.order.paymentMethod,
      orderUrl,
    });
  }

  const tasks: Array<Promise<unknown>> = [
    emitCustomerNotification({
      userIdHex: params.order.userId,
      type: notifType,
      title,
      message,
      href: `/account/orders/${encodeURIComponent(params.order.orderNumber)}`,
      orderNumber: params.order.orderNumber,
      dedupeKey: `order_status:${params.order.orderNumber}:${params.newStatus}`,
    }),
    sendAndRecordEmail({
      dedupeKey: `email:order_status:${params.order.orderNumber}:${params.newStatus}`,
      template: templateName,
      category: "transactional",
      to: params.order.customerSnapshot.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      userIdHex: params.order.userId,
      orderNumber: params.order.orderNumber,
    }),
  ];

  if (params.newStatus === "SHIPPED" || params.newStatus === "DELIVERED") {
    tasks.push(
      emitAdminNotification({
        type: "ORDER_STATUS",
        title: `Order ${params.order.orderNumber} ${statusLabel}`,
        message: `Order ${params.order.orderNumber} moved to ${statusLabel} by ${params.updatedByName}.`,
        href: `/admin/orders/${params.order.orderNumber}`,
        dedupeKey: `order_status:${params.order.orderNumber}:${params.newStatus}`,
      }),
    );
  }

  await Promise.allSettled(tasks);
}

/**
 * Dispatches tracking updates when courier details are attached or revised on a
 * shipped/out-for-delivery order.
 */
export async function notifyOrderShippingUpdated(params: {
  order: SerializedAdminOrder;
}): Promise<void> {
  if (!params.order.shippingInfo.trackingNumber && !params.order.shippingInfo.courierName) {
    return;
  }

  const appUrl = getAppUrl();
  const orderUrl = `${appUrl}/account/orders/${encodeURIComponent(params.order.orderNumber)}`;
  const trackKey = `${params.order.shippingInfo.courierName ?? ""}:${params.order.shippingInfo.trackingNumber ?? ""}`;

  const rendered = buildOrderShippedEmailTemplate({
    customerName: params.order.customerSnapshot.fullName,
    orderNumber: params.order.orderNumber,
    totalAmount: params.order.totalAmount,
    courierName: params.order.shippingInfo.courierName,
    trackingNumber: params.order.shippingInfo.trackingNumber,
    trackingUrl: params.order.shippingInfo.trackingUrl,
    estimatedDeliveryDate: params.order.shippingInfo.estimatedDeliveryDate,
    orderUrl,
  });

  await Promise.allSettled([
    emitCustomerNotification({
      userIdHex: params.order.userId,
      type: "ORDER_SHIPPED",
      title: `Tracking Updated for ${params.order.orderNumber}`,
      message: `${params.order.shippingInfo.courierName ?? "Courier"}${params.order.shippingInfo.trackingNumber ? ` · Tracking #${params.order.shippingInfo.trackingNumber}` : ""}`,
      href: `/account/orders/${encodeURIComponent(params.order.orderNumber)}`,
      orderNumber: params.order.orderNumber,
      dedupeKey: `order_tracking:${params.order.orderNumber}:${trackKey}`,
    }),
    sendAndRecordEmail({
      dedupeKey: `email:order_tracking:${params.order.orderNumber}:${trackKey}`,
      template: "order-shipped",
      category: "transactional",
      to: params.order.customerSnapshot.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      userIdHex: params.order.userId,
      orderNumber: params.order.orderNumber,
    }),
  ]);
}

/**
 * Dispatches cancellation confirmation to the customer AND admin cancellation
 * alerts (in-app + email).
 */
export async function notifyOrderCancelled(params: {
  order: SerializedAdminOrder;
  cancelledByRole: "customer" | "admin";
  actorName: string;
  reason: string | null;
}): Promise<void> {
  const appUrl = getAppUrl();
  const orderUrl = `${appUrl}/account/orders/${encodeURIComponent(params.order.orderNumber)}`;
  const adminOrderUrl = `${appUrl}/admin/orders/${encodeURIComponent(params.order.orderNumber)}`;

  const customerTpl = buildOrderCancelledEmailTemplate({
    customerName: params.order.customerSnapshot.fullName,
    orderNumber: params.order.orderNumber,
    totalAmount: params.order.totalAmount,
    cancelledByRole: params.cancelledByRole,
    reason: params.reason,
    orderUrl,
    shopUrl: `${appUrl}/shop`,
  });

  await Promise.allSettled([
    emitCustomerNotification({
      userIdHex: params.order.userId,
      type: "ORDER_CANCELLED",
      title: `Order ${params.order.orderNumber} Cancelled`,
      message:
        params.cancelledByRole === "customer"
          ? "Your order cancellation has been processed and items have been released."
          : `Your order was cancelled by URBAN THREADS.${params.reason ? ` Reason: ${params.reason}` : ""}`,
      href: `/account/orders/${encodeURIComponent(params.order.orderNumber)}`,
      orderNumber: params.order.orderNumber,
      dedupeKey: `order_cancelled:${params.order.orderNumber}`,
    }),
    sendAndRecordEmail({
      dedupeKey: `email:order_cancelled:${params.order.orderNumber}`,
      template: "order-cancelled",
      category: "transactional",
      to: params.order.customerSnapshot.email,
      subject: customerTpl.subject,
      html: customerTpl.html,
      text: customerTpl.text,
      userIdHex: params.order.userId,
      orderNumber: params.order.orderNumber,
    }),
    emitAdminNotification({
      type: "ORDER_CANCELLED",
      title: `Order Cancelled: ${params.order.orderNumber}`,
      message: `${params.actorName} (${params.cancelledByRole}) cancelled order ${params.order.orderNumber}.${params.reason ? ` Reason: ${params.reason}` : ""}`,
      href: `/admin/orders/${params.order.orderNumber}`,
      dedupeKey: `order_cancelled:${params.order.orderNumber}`,
    }),
    sendAdminAlertEmailSafe({
      dedupeKey: `email:admin_order_cancelled:${params.order.orderNumber}`,
      alertCategory: "Order Cancellation",
      title: `Order Cancelled: ${params.order.orderNumber}`,
      message: `Order ${params.order.orderNumber} was cancelled by ${params.actorName} (${params.cancelledByRole}). Reserved stock has been restored.`,
      details: [
        { label: "Order Number", value: params.order.orderNumber },
        { label: "Customer", value: params.order.customerSnapshot.fullName },
        {
          label: "Order Value",
          value: formatINRText(params.order.totalAmount),
        },
        ...(params.reason ? [{ label: "Reason", value: params.reason }] : []),
      ],
      actionLabel: "Inspect Cancelled Order",
      actionUrl: adminOrderUrl,
      orderNumber: params.order.orderNumber,
    }),
  ]);
}

/**
 * Emits in-app and admin alert emails when a product hits low-stock or zero-stock.
 */
export async function notifyProductStockAlert(params: {
  productIdHex: string;
  productName: string;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  orderNumber?: string;
}): Promise<void> {
  const appUrl = getAppUrl();

  if (params.stock <= 0) {
    const href = "/admin/inventory?stockFilter=OUT_OF_STOCK";
    const message = `${params.productName} (${params.sku}) has reached 0 units in stock${params.orderNumber ? ` after order ${params.orderNumber}` : ""}.`;
    await Promise.allSettled([
      emitAdminNotification({
        type: "OUT_OF_STOCK",
        title: "Product Out of Stock",
        message,
        href,
        dedupeKey: `stock_out:${params.productIdHex}`,
      }),
      sendAdminAlertEmailSafe({
        dedupeKey: `email:stock_out:${params.productIdHex}`,
        alertCategory: "Out of Stock",
        title: `Out of Stock: ${params.productName}`,
        message,
        details: [
          { label: "Product", value: params.productName },
          { label: "SKU", value: params.sku },
          { label: "Remaining Stock", value: "0 units" },
        ],
        actionLabel: "Open Inventory Manager",
        actionUrl: `${appUrl}${href}`,
      }),
    ]);
    return;
  }

  if (params.stock <= params.lowStockThreshold) {
    const href = "/admin/inventory?stockFilter=LOW_STOCK";
    const message = `${params.productName} (${params.sku}) is down to ${params.stock} units (threshold ≤ ${params.lowStockThreshold}).`;
    await Promise.allSettled([
      emitAdminNotification({
        type: "LOW_STOCK",
        title: "Low Stock Alert",
        message,
        href,
        dedupeKey: `stock_low:${params.productIdHex}`,
      }),
      sendAdminAlertEmailSafe({
        dedupeKey: `email:stock_low:${params.productIdHex}`,
        alertCategory: "Low Stock Warning",
        title: `Low Stock: ${params.productName}`,
        message,
        details: [
          { label: "Product", value: params.productName },
          { label: "SKU", value: params.sku },
          { label: "Remaining Stock", value: `${params.stock} units` },
          {
            label: "Configured Threshold",
            value: `${params.lowStockThreshold} units`,
          },
        ],
        actionLabel: "Review Low Stock Items",
        actionUrl: `${appUrl}${href}`,
      }),
    ]);
  }
}

/**
 * Records an in-app admin notification when stock is adjusted manually in the
 * warehouse inventory tool.
 */
export async function notifyAdminInventoryAdjustment(
  log: SerializedInventoryLog,
): Promise<void> {
  const deltaText = log.delta >= 0 ? `+${log.delta}` : String(log.delta);
  await emitAdminNotification({
    type: "INVENTORY_ADJUSTMENT",
    title: `Inventory Updated: ${log.productName}`,
    message: `${log.variantSku || log.sku} adjusted ${log.previousStock} → ${log.newStock} (${deltaText}) by ${log.adminName}. Reason: ${log.reason}`,
    href: "/admin/inventory",
    dedupeKey: `inv_log:${log.id}`,
  });
}
