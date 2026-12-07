# Store Owner Dashboard Usage Guide

Every store owner signs in via `/admin/login` and operates inside a strictly tenant-isolated `/admin` workspace bound to their assigned `storeId`.

## Core Modules
- **Dashboard (`/admin`)**: Real-time revenue, orders, low-stock count, pending shipments (`?shippingFilter=NEEDS_SHIPMENT`), delayed orders (`?shippingFilter=DELAYED`), and unresolved support tickets.
- **Products (`/admin/products`) & Categories (`/admin/categories`)**:
  - Upload product and category images directly from the Admin UI (`POST /api/admin/upload` converts to optimized WebP/JPEG on disk under `public/uploads/products/`).
  - Manage sizes, colours, compare-at MRP, and per-variant SKU matrices.
  - Creation respects your assigned SaaS plan limits (`maxProducts`, `maxCategories`).
- **Inventory (`/admin/inventory`)**:
  - Filter by `In Stock`, `Low Stock`, or `Out of Stock`.
  - Select multiple SKU rows to run **Bulk Inventory Updates**, or adjust individual variants with mandatory reason tracking (`inventoryLogs`).
- **Orders (`/admin/orders` & `/admin/orders/[orderNumber]`)**:
  - Uses a streamlined 3-step fulfillment lifecycle: **Order Placed (`PLACED`) → Order Confirmed (`CONFIRMED`) → Delivered (`DELIVERED`)**, plus **Cancelled (`CANCELLED`)**.
  - Product inventory is automatically deducted when a customer confirms an order at checkout and restored if the order is cancelled.
  - Record COD payment collection (`PENDING` → `PAID`) and print HTML tax invoices (`/api/orders/[orderNumber]/invoice`).
- **Notifications (`/admin/notifications` & Admin Bell)**:
  - Focused strictly on essential actionable store alerts: **New Order Received**, **Order Cancelled by Customer**, and **Low / Out of Stock** warnings.
  - Customers receive only the 4 core order alerts (**Order Placed**, **Order Confirmed**, **Order Delivered**, **Order Cancelled**).
  - Includes live background polling with a built-in Web Audio chime and a one-click Mute/Enable sound toggle.
- **Discounts & Banners (`/admin/coupons`)**: Manage store coupon codes (applied to the customer's bag subtotal) and scheduled homepage promotional banners.
- **Returns (`/admin/returns`) & Support (`/admin/support`)**: Review return/replacement requests, track manual COD refunds, publish storefront FAQs, and reply to customer tickets.
- **Launch Readiness (`/admin/onboarding`)**: Automatically shown in the sidebar while a store's status is `ONBOARDING` (hidden once the store is live/`ACTIVE`) to track launch checklist completion and current SaaS plan usage (`products`, `categories`, `monthlyOrders`, `admins`).
- **Audit Logs (`/admin/audit-logs`)**: Searchable activity log showing changes performed inside your store only.
- **Store Settings (`/admin/settings`)**: Update branding, logo, colour palette, contact info, delivery charges, low-stock threshold, abandoned-cart threshold, and policies.
