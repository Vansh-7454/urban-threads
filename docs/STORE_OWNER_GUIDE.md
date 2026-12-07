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
- **Orders & Shipping (`/admin/orders` & `/admin/orders/[orderNumber]`)**:
  - Update allowed order lifecycle transitions (`PLACED` → `CONFIRMED` → `PROCESSING` → `PACKED` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED` or `CANCELLED`).
  - Use **Shiprocket** shipment/label creation and tracking sync when Shiprocket credentials are configured in `.env.local`, or **Manual Courier & Tracking** otherwise.
  - Print HTML tax invoices (`/api/orders/[orderNumber]/invoice`).
- **Discounts & Banners (`/admin/coupons`)**: Manage store coupon codes and scheduled promotional campaigns.
- **Returns (`/admin/returns`) & Support (`/admin/support`)**: Review return/replacement requests, track manual COD refunds, publish storefront FAQs, and reply to customer tickets.
- **Launch Readiness (`/admin/onboarding`)**: Track checklist completion and current SaaS plan usage (`products`, `categories`, `monthlyOrders`, `admins`).
- **Audit Logs (`/admin/audit-logs`)**: Searchable activity log showing changes performed inside your store only.
- **Store Settings (`/admin/settings`)**: Update branding, logo, colour palette, contact info, delivery charges, low-stock threshold, abandoned-cart threshold, and policies.
