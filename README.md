# URBAN THREADS

**Everyday Style. Elevated.**

URBAN THREADS is a modern Indian fashion & clothing e-commerce platform built with Next.js App Router, TypeScript, Tailwind CSS, and the official MongoDB Node.js driver.

## Technology Stack

- **Framework:** Next.js (App Router) + React 19
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 with editorial brand design tokens
- **Database:** MongoDB Atlas via the official `mongodb` Node.js driver (no Mongoose)
- **Validation:** Zod
- **Security:** `bcryptjs` password hashing, HTTP-only session cookie architecture, `server-only` boundaries, NoSQL input sanitization
- **Media & Storage:** AWS S3 SDK (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) + `sharp`
- **Icons & Motion:** `lucide-react`, `framer-motion`
- **Deployment:** Vercel

## Prerequisites

- Node.js `>= 20.x` (tested on Node 22)
- npm `>= 10.x`
- A MongoDB Atlas cluster (or local MongoDB instance)
- An AWS S3 bucket (required for product image uploads in later phases)

## Installation

1. Clone or open the `urban-threads-ecommerce` repository.
2. Install dependencies:

```bash
npm install
```

3. Create your local environment file from the template:

```bash
cp .env.example .env.local
```

4. Populate `.env.local` with your credentials (never commit `.env.local`).

## Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Useful verification scripts:

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint check
npm run test:unit   # Node unit test suite (readiness, pricing, redaction, order state machine)
npm run test:e2e    # Live SaaS multi-tenant API & end-to-end integration tests (requires .next-build)
npm run build       # Production build
npm run start       # Start production server
```

## Client & Platform Documentation

- [Client Setup & Onboarding Guide](./docs/CLIENT_SETUP_GUIDE.md)
- [Store Owner Dashboard Guide](./docs/STORE_OWNER_GUIDE.md)
- [Platform Super-Admin Operations Guide](./docs/PLATFORM_SUPER_ADMIN_GUIDE.md)
- [Environment Variables & Third-Party Integrations](./docs/ENVIRONMENT_AND_INTEGRATIONS.md)
- [Troubleshooting, Backup & Deployment Checklist](./docs/TROUBLESHOOTING_AND_DEPLOYMENT.md)

## MongoDB Atlas Connection

1. Create a free or dedicated cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write permissions for the `urban_threads` database.
3. Whitelist your development IP address (or `0.0.0.0/0` for Vercel serverless deployments, combined with strong credentials).
4. Copy the Node.js connection string into `MONGODB_URI` in `.env.local` and keep `MONGODB_DB=urban_threads`.
5. The shared connection utility lives in `src/lib/mongodb.ts` and connects lazily on first database call while reusing the `MongoClient` across requests and Next.js HMR reloads.

Planned collections (`src/config/database.ts`):
`users`, `products`, `categories`, `carts`, `addresses`, `orders`, `payments`, `coupons`, `reviews`, `wishlists`, `sessions`, `auditlogs`.

## Environment Variables

See `.env.example` for the full list:

| Variable | Scope | Description |
| --- | --- | --- |
| `MONGODB_URI` | Server-only | MongoDB Atlas connection string |
| `MONGODB_DB` | Server-only | Database name (defaults to `urban_threads`) |
| `SESSION_SECRET` | Server-only | High-entropy secret (>= 32 chars) for signing sessions |
| `AWS_ACCESS_KEY_ID` | Server-only | AWS IAM access key for S3 media storage |
| `AWS_SECRET_ACCESS_KEY` | Server-only | AWS IAM secret key for S3 media storage |
| `AWS_REGION` | Server-only | AWS region (e.g. `ap-south-1`) |
| `AWS_S3_BUCKET` | Server-only | S3 bucket name for product & brand assets |
| `WHATSAPP_TOKEN` | Server-only | Meta WhatsApp Cloud API access token (future phase) |
| `WHATSAPP_PHONE_NUMBER_ID` | Server-only | WhatsApp Business phone number ID (future phase) |
| `WHATSAPP_API_VERSION` | Server-only | Graph API version (future phase) |
| `WHATSAPP_ORDER_TEMPLATE` | Server-only | Approved order notification template name (future phase) |
| `LEAD_ALERT_TO` | Server-only | Recipient number for order/lead alerts (future phase) |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical application URL (e.g. `http://localhost:3000`) |

## Project Folder Structure

```text
src/
  app/
    (store)/          # Customer storefront routes (home, shop, product, category, cart, checkout, account)
    admin/            # Admin dashboard routes
    login/            # Customer login route
    register/         # Customer registration route
    api/              # Server API route handlers (health, future domain endpoints)
    layout.tsx        # Root layout & typography setup
    globals.css       # Tailwind CSS v4 & URBAN THREADS design tokens
  components/         # Modular UI components grouped by domain
  config/             # Site metadata, database constants, theme tokens, server env validation
  hooks/              # Reusable client hooks
  lib/                # Core server/shared utilities (mongodb, auth, storage, validation, utils)
  types/              # Shared TypeScript interfaces & types
public/
  images/             # Static banners, products, categories, brand assets
  icons/              # Static icon assets
scripts/              # Database seed & maintenance scripts
```

## Git Workflow

- `main` is the primary protected branch.
- Create feature branches per phase/task (e.g., `phase-1/project-setup`, `feat/catalog-api`).
- Never commit `.env.local` or any secrets.
- Run `npm run typecheck`, `npm run lint`, and `npm run build` before opening a pull request.

## Development Roadmap

- **Phase 1 (Current):** Project setup, technical architecture, MongoDB driver module, design tokens, and security foundation.
- **Phase 2:** Database schemas, indexes, seed scripts, and authentication (register, login, sessions, role guards).
- **Phase 3:** Storefront layout, homepage, product catalog, category browsing, search, and product detail pages.
- **Phase 4:** Cart, wishlist, address book, and Cash on Delivery (COD) checkout & order lifecycle.
- **Phase 5:** Admin dashboard, product CRUD with Sharp + S3 image pipeline, and inventory management.
- **Phase 6:** Online payments, WhatsApp order notifications, coupons, reviews, and production hardening.
