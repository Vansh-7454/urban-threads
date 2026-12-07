# Deployment, Backup & Troubleshooting Checklist

## 1. Pre-Deployment Checklist
1. Confirm `.env.local` / host secrets include `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET` (≥32 chars), and `NEXT_PUBLIC_APP_URL`.
2. Run static and automated checks:
   ```bash
   npm run typecheck
   npm run lint
   npm run test:unit
   npm run build
   ```
3. Verify `/api/health` returns `200` with `database.connected: true` after startup.
4. Promote at least one initial super admin (`npm run db:promote-admin -- <email> --super-admin`) so `/platform` is accessible.

## 2. Database Backup & Recovery Checklist
- **Atlas Snapshots**: Enable continuous cloud backups / scheduled daily snapshots on your MongoDB Atlas cluster before onboarding live tenants.
- **Logical Export (`mongodump`)**:
  ```bash
  mongodump --uri="$MONGODB_URI" --db="$MONGODB_DB" --out="./backups/$(date +%Y-%m-%d)"
  ```
- **Collections to Verify in Backups**: `stores`, `saasPlans`, `storeSettings`, `users`, `products`, `categories`, `orders`, `returns`, `inventoryLogs`, `auditlogs`, `supportTickets`, `coupons`.

## 3. Common Troubleshooting
- **MongoDB `querySrv ETIMEOUT` / connection errors**:
  - Verify Atlas Network Access IP allowlist permits your server/local IP and outbound DNS port 53/TLS 27017 is open.
- **Onboarding link shows "Expired" or "Invalid"**:
  - Invites expire after the configured hours (`expiresInHours`) and are single-use. Issue a fresh invite from `/platform` and check `NEXT_PUBLIC_APP_URL` matches your public origin.
- **Store cannot be marked Launch Ready**:
  - Visit `/admin/onboarding` to inspect which of the 6 checklist gates (Branding & Logo, Active Product + Category, Contact Info, Shipping Rules, Policies, Admin Account) is incomplete.
- **Emails show `SKIPPED_UNCONFIGURED`**:
  - Both `RESEND_API_KEY` and `EMAIL_FROM` must be configured in server environment variables; once set, retry failed items from `/platform/reliability`.
- **Shiprocket button shows `503`**:
  - Shiprocket credentials are unset; configure `SHIPROCKET_EMAIL` and `SHIPROCKET_PASSWORD` on the server or use Manual Courier & Tracking on the order detail page.
