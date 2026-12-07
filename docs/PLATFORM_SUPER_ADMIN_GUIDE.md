# Platform Super-Admin Operations Guide

Platform super admins (`role: "super_admin"`) manage the entire multi-tenant URBAN THREADS SaaS fleet from `/platform`.

## Provisioning a Platform Super Admin
1. Register the user account via `/register`.
2. Promote via CLI:
   ```bash
   npm run db:promote-admin -- owner@domain.in --super-admin
   ```
3. Sign in at `/admin/login` (automatically redirects `super_admin` to `/platform`).

## Super-Admin Modules (`/platform`)
- **Stores & Onboarding (`/platform`)**:
  - Click **Invite New Store Owner** to create an isolated `stores` record, `storeSettings` record, and single-use expiring onboarding link (`/onboarding/<token>`). If Resend email is configured, an invite email is sent automatically; otherwise copy the generated link directly.
  - Review each store's live **Launch Readiness %** and **Plan Usage**.
  - **Approve Launch**: Blocked automatically by server validation until all 6 setup checks pass.
  - **Request Changes / Suspend / Reactivate**: Suspended stores immediately return unavailable status on `/s/<slug>` and reject cart/checkout API calls.
- **SaaS Plans & Feature Limits (`/platform/plans`)**:
  - Customize `STARTER`, `GROWTH`, and `ENTERPRISE` limits (`maxProducts`, `maxCategories`, `maxMonthlyOrders`, `maxAdminUsers`, audit retention days). Set `0` for unlimited quotas.
  - *Note*: Subscription payment billing is intentionally decoupled from store operations until an approved billing provider and credentials are integrated.
- **Cross-Store Audit Logs (`/platform/audit-logs`)**:
  - Filter across all stores by actor, action (`PRODUCT_CREATED`, `ORDER_STATUS_UPDATED`, `STORE_LAUNCH_APPROVED`, etc.), or search text. Passwords, tokens, hashes, and API keys are automatically redacted.
- **Reliability & Safe Retries (`/platform/reliability`)**:
  - Inspect live MongoDB connection health/ping latency (`GET /api/health` and `GET /api/health/detailed`).
  - View centralized `platformErrors` (5xx API, email, shipping sync exceptions) and failed `emailLogs`.
  - Execute bounded, idempotent retries (`POST /api/platform/reliability/retry`) or mark errors resolved.
