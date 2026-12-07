import "server-only";
import { escapeHtml, formatEmailINR } from "@/lib/email/templates/layout";
import type { SerializedStoreSettings } from "@/types/admin";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type SerializedCustomerOrder,
} from "@/types/order";

export function renderOrderInvoiceHtml(
  order: SerializedCustomerOrder,
  settings: SerializedStoreSettings,
): string {
  const addr = order.shippingAddressSnapshot;
  const ship = order.shippingInfo;
  const rows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid #eadad2;">${idx + 1}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #eadad2;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="font-size: 12px; color: #5c5058;">SKU: ${escapeHtml(item.variantSku || "STUDIO")} · Size ${escapeHtml(item.selectedSize)} · ${escapeHtml(item.selectedColor)}</span>
        </td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #eadad2; text-align: right;">${item.quantity}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #eadad2; text-align: right;">${formatEmailINR(item.unitPrice)}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #eadad2; text-align: right; font-weight: 600;">${formatEmailINR(item.itemSubtotal)}</td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tax Invoice ${escapeHtml(order.orderNumber)} — ${escapeHtml(settings.storeName)}</title>
  <style>
    body { margin: 0; padding: 24px; background: #fff8ef; color: #302a30; font-family: "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif; }
    .sheet { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #d9bdb3; border-radius: 16px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #f7e7dc; padding-bottom: 20px; }
    .brand { font-family: Georgia, serif; font-size: 28px; color: #4a3048; margin: 0; letter-spacing: 0.04em; }
    .muted { color: #5c5058; font-size: 12px; line-height: 1.5; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0; }
    .box { background: #fff8ef; border: 1px solid #eadad2; border-radius: 12px; padding: 14px; font-size: 13px; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #76536d; border-bottom: 2px solid #d9bdb3; padding: 8px; }
    .totals { width: 300px; margin-left: auto; margin-top: 18px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { border-top: 2px solid #4a3048; margin-top: 6px; padding-top: 8px !important; font-size: 16px; font-weight: 700; color: #4a3048; }
    .print-bar { max-width: 820px; margin: 0 auto 14px auto; display: flex; justify-content: flex-end; }
    .btn { background: #76536d; color: #fff8ef; border: 0; border-radius: 999px; padding: 8px 18px; font-size: 12px; font-weight: 600; cursor: pointer; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .print-bar { display: none; }
      .sheet { border: 0; border-radius: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <main class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">${escapeHtml(settings.storeName)}</h1>
        <p class="muted">${escapeHtml(settings.tagline)}<br/>${escapeHtml(settings.storeAddress)}<br/>${escapeHtml(settings.contactEmail)} · ${escapeHtml(settings.contactPhone)}</p>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #76536d;">Retail Tax Invoice &amp; Dispatch Slip</div>
        <div style="font-family: monospace; font-size: 16px; font-weight: 700; color: #4a3048; margin-top: 4px;">${escapeHtml(order.orderNumber)}</div>
        <div class="muted">
          Date: ${escapeHtml(new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }))}<br/>
          Status: ${escapeHtml(ORDER_STATUS_LABELS[order.orderStatus])}<br/>
          Payment: ${escapeHtml(PAYMENT_STATUS_LABELS[order.paymentStatus])}
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="box">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #76536d; margin-bottom: 4px;">Billed &amp; Shipped To</div>
        <strong>${escapeHtml(addr.fullName)}</strong><br/>
        ${escapeHtml(addr.houseNumberOrBuilding)}, ${escapeHtml(addr.locality)}<br/>
        ${addr.landmark ? `Near ${escapeHtml(addr.landmark)}<br/>` : ""}
        ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} – ${escapeHtml(addr.pincode)}<br/>
        Phone: +91 ${escapeHtml(addr.phoneNumber)}
      </div>
      <div class="box">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #76536d; margin-bottom: 4px;">Courier &amp; Dispatch Details</div>
        <strong>Method:</strong> Cash on Delivery (${escapeHtml(order.paymentMethod)})<br/>
        <strong>Courier:</strong> ${escapeHtml(ship.courierName ?? "Studio Dispatch")}<br/>
        <strong>Tracking / AWB:</strong> <span style="font-family: monospace;">${escapeHtml(ship.trackingNumber ?? "Pending assignment")}</span><br/>
        ${ship.shipmentId ? `<strong>Shipment ID:</strong> <span style="font-family: monospace;">${escapeHtml(ship.shipmentId)}</span><br/>` : ""}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Garment Description</th>
          <th style="text-align: right;">Qty</th>
          <th style="text-align: right;">Rate</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div><span>Merchandise Subtotal</span><span>${formatEmailINR(order.subtotal)}</span></div>
      ${order.discount > 0 ? `<div><span>Savings &amp; Discounts</span><span>−${formatEmailINR(order.discount)}</span></div>` : ""}
      <div><span>Pan-India Shipping</span><span>${order.shippingCharge === 0 ? "Complimentary" : formatEmailINR(order.shippingCharge)}</span></div>
      <div class="grand"><span>Total Payable (Inclusive of GST)</span><span>${formatEmailINR(order.totalAmount)}</span></div>
    </div>

    <p class="muted" style="margin-top: 28px; border-top: 1px solid #eadad2; padding-top: 12px;">
      This is a computer-generated retail invoice issued by ${escapeHtml(settings.storeName)}. Eligible unworn pieces qualify for 14-day return or size exchange from delivery.
    </p>
  </main>
</body>
</html>`;
}
