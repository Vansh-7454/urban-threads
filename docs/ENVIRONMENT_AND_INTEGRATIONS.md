# Environment Variables & Third-Party Integrations

Configure server secrets in `.env.local` (never expose provider credentials in `NEXT_PUBLIC_*` variables or client bundles).

## Core Required Environment Variables
| Variable | Purpose | Required |
| --- | --- | --- |
| `MONGODB_URI` | MongoDB connection string (Atlas or standalone) | Yes |
| `MONGODB_DB` | Database name (default: `urban_threads`) | Yes |
| `SESSION_SECRET` | Random 32+ char secret for HMAC token hashing (sessions, password resets, onboarding invites) | Yes |
| `NEXT_PUBLIC_APP_URL` | Canonical base URL used in emails, metadata, and invite links (e.g. `https://yourdomain.com`) | Yes |

## Optional Email Integration (Resend)
| Variable | Purpose | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | Resend API key (`re_...`) | Without this, emails log `SKIPPED_UNCONFIGURED` cleanly without faking delivery |
| `EMAIL_FROM` | Verified sender address (`Store <care@domain>`) | Required when `RESEND_API_KEY` is set |
| `EMAIL_REPLY_TO` | Reply-to address | Optional |
| `ADMIN_ALERT_EMAIL` | Recipient for high-priority admin alerts | Optional |

## Optional Shipping Integration (Shiprocket)
| Variable | Purpose | Notes |
| --- | --- | --- |
| `SHIPROCKET_EMAIL` | Shiprocket API user email | When unset, provider calls return `503` and orders use Manual Courier tracking |
| `SHIPROCKET_PASSWORD` | Shiprocket API password | Server-only |
| `SHIPROCKET_PICKUP_LOCATION` | Configured pickup location name in Shiprocket | Default: `Primary` |
| `SHIPROCKET_WEBHOOK_SECRET` | Secret token / HMAC secret for `POST /api/webhooks/shiprocket` | Validates `x-api-key` or HMAC `x-shiprocket-signature` |

## Media Upload Storage Note
- Admin uploads via `/api/admin/upload` save compressed WebP/JPEG files locally to `public/uploads/products/`.
- If deploying to an ephemeral/serverless container host without persistent disk storage, wire object storage (e.g., S3 / Cloudflare R2 / Cloudinary) before production launch.

## Automated Billing Note
- SaaS plan tiers (`STARTER`, `GROWTH`, `ENTERPRISE`) enforce usage limits directly in MongoDB. Automated recurring SaaS billing requires connecting an approved payment gateway and webhook secret separately.
