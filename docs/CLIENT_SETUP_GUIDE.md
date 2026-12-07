# Client Store Setup & Onboarding Guide

This guide walks newly invited clothing-store owners through provisioning an isolated store workspace on the **URBAN THREADS SaaS** platform.

## 1. Accepting Your Invitation Link
1. Open the private, single-use `/onboarding/<token>` link sent by the platform super admin (valid until the configured expiry date).
2. Enter your **Store Owner account** details (first name, last name, phone, and a strong password of at least 8 characters).
3. Configure **Store Profile & Branding**:
   - Store Display Name and Brand Tagline
   - Brand Logo URL (relative path such as `/images/brand/...` or HTTPS URL; after login you can upload directly from **Store Settings**)
   - Primary & Accent Brand Colours (`#RRGGBB`) — CSS variables apply solely to `/s/<your-slug>` and never affect other stores.
4. Enter **Contact & Delivery Rules** (`contactEmail`, `contactPhone`, `storeAddress`, standard shipping fee INR, free-shipping threshold INR).
5. Publish **Store Policies** (`Return Policy`, `Shipping Policy`, `Privacy Policy`, `Terms & Conditions`).
6. Click **Activate Store Workspace** to sign in automatically to `/admin/onboarding`.

## 2. Completing the 6-Point Launch Readiness Checklist
Before a store can go live, all 6 checklist items evaluated on `/admin/onboarding` (`GET /api/admin/store-readiness`) must pass:
1. **Store Branding & Logo** — Name, tagline, primary colour, and uploaded/linked logo.
2. **Products & Categories** — Create at least one active category (`/admin/categories`) and one active product (`/admin/products/new`).
3. **Contact Details** — Support email, phone, and studio/warehouse address in `/admin/settings`.
4. **Shipping Configuration** — Shipping charge and free-shipping threshold configured (`Manual Courier` mode works out of the box; optional Shiprocket keys are server-managed).
5. **Store Policies** — Return, shipping, and privacy policies populated (at least 15 characters each).
6. **Store Admin Account** — Active owner admin account linked to the store.

## 3. Submitting for Launch Review
- Once progress reaches **100% (6/6)** on `/admin/onboarding`, click **Submit for Launch Review** (`POST /api/admin/store-readiness/submit`).
- Your platform super admin reviews the checklist in `/platform` and marks the store `ACTIVE` / `LIVE`.
- Your branded storefront is live at `/s/<storeSlug>`.
