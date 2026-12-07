import {
  escapeHtml,
  formatEmailINR,
  renderAddressCardHtml,
  renderBrandEmailLayout,
  renderOrderItemsTableHtml,
  type RenderedEmailTemplate,
} from "@/lib/email/templates/layout";
import type { OrderAddressSnapshot, SerializedOrderItem } from "@/types/order";

export interface OrderConfirmationEmailInput {
  customerName: string;
  orderNumber: string;
  items: ReadonlyArray<
    Pick<
      SerializedOrderItem,
      | "productName"
      | "selectedSize"
      | "selectedColor"
      | "quantity"
      | "itemSubtotal"
    >
  >;
  subtotal: number;
  discount: number;
  shippingCharge: number;
  totalAmount: number;
  paymentMethod: string;
  shippingAddress: OrderAddressSnapshot;
  orderUrl: string;
}

export function buildOrderConfirmationEmailTemplate(
  input: OrderConfirmationEmailInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.customerName);
  const safeOrderNum = escapeHtml(input.orderNumber);

  const subject = `Order Confirmed: ${input.orderNumber} — URBAN THREADS`;

  const discountRow =
    input.discount > 0
      ? `<tr>
          <td style="padding: 4px 0; color: #5C5058;">Discount</td>
          <td align="right" style="padding: 4px 0; color: #76536D;">-${formatEmailINR(input.discount)}</td>
        </tr>`
      : "";

  const bodyHtml = `
    <p style="margin: 0 0 12px 0;">Namaste ${safeName},</p>
    <p style="margin: 0 0 14px 0;">
      Thank you for your order. We have received your request and reserved your pieces.
    </p>
    <div style="padding: 12px 16px; border-radius: 12px; background-color: #F7E7DC; font-size: 13px; color: #4A3048;">
      <strong>Order Number:</strong> <span style="font-family: monospace; font-weight: 700;">${safeOrderNum}</span><br />
      <strong>Payment Method:</strong> ${escapeHtml(input.paymentMethod === "COD" ? "Cash on Delivery (Pay upon delivery)" : input.paymentMethod)}<br />
      <strong>Status:</strong> Order Placed
    </div>

    ${renderOrderItemsTableHtml(input.items)}

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px; color: #302A30;">
      <tr>
        <td style="padding: 4px 0; color: #5C5058;">Subtotal</td>
        <td align="right" style="padding: 4px 0;">${formatEmailINR(input.subtotal)}</td>
      </tr>
      ${discountRow}
      <tr>
        <td style="padding: 4px 0; color: #5C5058;">Shipping</td>
        <td align="right" style="padding: 4px 0;">${input.shippingCharge === 0 ? "Complimentary" : formatEmailINR(input.shippingCharge)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 0 0 0; border-top: 1px solid #D9BDB3; font-size: 16px; font-weight: 700; color: #4A3048;">
          Total Payable (${escapeHtml(input.paymentMethod)})
        </td>
        <td align="right" style="padding: 10px 0 0 0; border-top: 1px solid #D9BDB3; font-size: 18px; font-weight: 700; color: #4A3048;">
          ${formatEmailINR(input.totalAmount)}
        </td>
      </tr>
    </table>

    ${renderAddressCardHtml(input.shippingAddress)}`;

  const html = renderBrandEmailLayout({
    preheader: `Your URBAN THREADS order ${input.orderNumber} is confirmed.`,
    eyebrow: "Order Confirmation",
    heading: `Order ${input.orderNumber} Confirmed`,
    bodyHtml,
    ctaLabel: "Track Your Order",
    ctaUrl: input.orderUrl,
  });

  const itemLines = input.items.map(
    (it) =>
      `- ${it.productName} (Size ${it.selectedSize}, ${it.selectedColor}) x${it.quantity}: ${formatEmailINR(it.itemSubtotal)}`,
  );

  const text = [
    `Namaste ${input.customerName},`,
    "",
    `Your URBAN THREADS order ${input.orderNumber} has been confirmed!`,
    "",
    "Order Summary:",
    ...itemLines,
    "",
    `Subtotal: ${formatEmailINR(input.subtotal)}`,
    ...(input.discount > 0
      ? [`Discount: -${formatEmailINR(input.discount)}`]
      : []),
    `Shipping: ${input.shippingCharge === 0 ? "Complimentary" : formatEmailINR(input.shippingCharge)}`,
    `Total (${input.paymentMethod}): ${formatEmailINR(input.totalAmount)}`,
    "",
    `Deliver to: ${input.shippingAddress.fullName}, ${input.shippingAddress.houseNumberOrBuilding}, ${input.shippingAddress.locality}, ${input.shippingAddress.city}, ${input.shippingAddress.state} - ${input.shippingAddress.pincode}`,
    "",
    `View & track order: ${input.orderUrl}`,
  ].join("\n");

  return { subject, html, text };
}
