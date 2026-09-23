# Operations Runbook

Production operations guide for Ajeeb Web (Vercel + Supabase).

For staging-specific steps, see `STAGING_DEPLOYMENT_CHECKLIST.md`.

---

## Deployment order

**Always apply database changes before deploying the app.**

```
1. Supabase migrations (00001 → 00014, in order)
2. Seed / demo data (staging only)
3. Vercel environment variables
4. Deploy app (Vercel Git integration or CLI)
5. Post-deploy verification (see checklist below)
```

### Why migration-first?

Migration `00012_place_customer_order.sql` adds the `place_customer_order` RPC used by checkout. Deploying the app before migrations are applied will break order placement. Migration `00013_realtime_publication.sql` configures Realtime for live order updates. Migration `00014_delivery_failed_order_status.sql` adds the `delivery_failed` order status used when a driver marks delivery as failed.

### Migrations (apply in order)

| # | File |
|---|------|
| 1 | `00001_initial_schema.sql` |
| 2 | `00002_customer_order_loop.sql` |
| 3 | `00003_hardening_rls.sql` |
| 4 | `00004_driver_loop.sql` |
| 5 | `00005_driver_order_status_history_rls.sql` |
| 6 | `00006_public_product_visibility.sql` |
| 7 | `00007_admin_read_policies.sql` |
| 8 | `00008_merchant_onboarding.sql` |
| 9 | `00009_admin_subscription_write_policies.sql` |
| 10 | `00010_security_rls_hardening.sql` |
| 11 | `00011_users_role_guard_trigger.sql` |
| 12 | `00012_place_customer_order.sql` |
| 13 | `00013_realtime_publication.sql` |
| 14 | `00014_delivery_failed_order_status.sql` |

Apply via Supabase Dashboard → SQL Editor, or `supabase db push` if using the CLI.

### Realtime

Migration `00013` publishes `orders`, `order_status_history`, and `deliveries` to `supabase_realtime`. Apply it as part of the standard `00001` → `00014` sequence on new environments.

**Legacy:** Environments that predate `00013` may run `npm run enable:realtime` and apply the printed SQL manually (same content as `00013`).

---

## Environment checklist

Set in Vercel **Project → Settings → Environment Variables**:

| Variable | Exposure | Required | Notes |
|----------|----------|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Client | Yes | Must match the Supabase project where migrations were applied |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client | Yes | Anon key from the same project |
| `NEXT_PUBLIC_APP_URL` | Client | Yes | e.g. `https://your-app.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_SENTRY_DSN` | Client | No | Sentry DSN for browser error reporting; SDK no-ops when unset |
| `SENTRY_DSN` | Server | No | Optional server-only DSN override; falls back to `NEXT_PUBLIC_SENTRY_DSN` |
| `SENTRY_ENVIRONMENT` | Server | No | e.g. `production`, `staging` — defaults to `VERCEL_ENV` or `NODE_ENV` |
| `SENTRY_RELEASE` | Server | No | Git SHA for release grouping; defaults to `VERCEL_GIT_COMMIT_SHA` |
| `SENTRY_AUTH_TOKEN` | Build / CI | No | Source map upload at build time only — never prefix with `NEXT_PUBLIC_` |
| `SENTRY_ORG` | Build / CI | No | Sentry organization slug (with `SENTRY_AUTH_TOKEN` for source maps) |
| `SENTRY_PROJECT` | Build / CI | No | Sentry project slug (with `SENTRY_AUTH_TOKEN` for source maps) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server / scripts | Staging demos | Operational scripts only (`seed:demo-users`, `reset:demo-orders`, verify scripts). Runtime app code uses authenticated user sessions with the anon key and RLS — not the service role. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Client | Optional | Map picker and address autocomplete only |

**Never** prefix `SUPABASE_SERVICE_ROLE_KEY` or `SENTRY_AUTH_TOKEN` with `NEXT_PUBLIC_`.

### Error monitoring (Sentry)

Infrastructure is wired via `@sentry/nextjs` (`instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`). Client error boundaries (`global-error.tsx`, `[locale]/error.tsx`) report via `reportBoundaryError` with tag `error.boundary`. **Reporting is disabled until a DSN is set** — no behavior change in environments without Sentry env vars.

Uncaught server request errors are captured by `onRequestError`. Production client boundaries skip reporting when `error.digest` is set to avoid duplicating the server event.

1. Create a Sentry project for Ajeeb Web
2. Set `NEXT_PUBLIC_SENTRY_DSN` in Vercel (Production + Preview)
3. Optionally set `SENTRY_DSN` server-only if you prefer not to reuse the public DSN on the server
4. For readable production stack traces, add `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` to the **build** environment (Vercel or CI only)
5. Configure Sentry alerts (email/Slack) for new issues and error-rate spikes
6. On staging, confirm a test error appears once in Sentry (not duplicated for server-rendered failures)

Pair with the health endpoint: HTTP 200 on `/api/health` confirms availability; Sentry confirms runtime failures.

For local verification scripts, copy values to `apps/web/.env.local` (gitignored).

### Supabase Auth (staging / demo)

- **Authentication → Providers → Email → Confirm email: OFF** (for demo accounts without inbox access)

---

## Post-deploy verification checklist

### Health endpoint (readiness)

After deploy, confirm the app and Supabase dependency are reachable:

```bash
curl -fsS "${NEXT_PUBLIC_APP_URL}/api/health"
```

Expected **HTTP 200** and JSON:

```json
{
  "status": "ok",
  "timestamp": "<ISO-8601>",
  "checks": { "app": "ok", "supabase": "ok" }
}
```

**HTTP 503** with `"supabase": "unavailable"` means the app is running but cannot reach Supabase (wrong env, project down, or network). Do not promote the deployment until this returns 200.

The check uses the anon key and a read-only query against public `categories` data — no service role, no writes.

---

Run from `apps/web` with `.env.local` pointing at the target Supabase project.

**Warning:** `verify:e2e` creates a real order and mutates stock. Use against **staging** or a dedicated test project — not production with live data.

```bash
cd apps/web
npm ci

# Optional before verify on staging demos
npm run reset:demo-orders

npm run verify:e2e          # full order lifecycle + stock integrity
npm run verify:security     # role-escalation + catalog visibility
npm run verify:realtime     # live postgres_changes on orders
```

### Manual smoke (browser)

- [ ] Open `NEXT_PUBLIC_APP_URL` → redirects to `/ar`
- [ ] Customer login works
- [ ] `/ar/stores` loads nearby merchants
- [ ] Merchant inbox receives new orders (live via Realtime when `00013` is applied)

### CI (app build only)

GitHub Actions runs `typecheck`, `lint`, and `build` on pull requests and pushes to `main`. CI does **not** run verify scripts (they require Supabase credentials and mutate data).

---

## Rollback procedure

### App rollback (fastest)

1. Open Vercel → Project → Deployments
2. Find the last known-good deployment
3. Click **⋯ → Promote to Production** (or redeploy that commit)

App rollback does **not** revert database migrations.

### Database rollback

There are **no down migrations** in this repository. Options:

| Situation | Action |
|-----------|--------|
| Bad app deploy, DB unchanged | Revert Vercel deployment only |
| Bad migration already applied | Forward-fix with a corrective migration, or restore from backup (see below) |
| `00012` applied, app reverted to pre-RPC code | Old app cannot place orders correctly — redeploy new app or do not revert app alone |

**Never** drop `place_customer_order` or `idempotency_key` while the current app is live.

### Incident response order

1. Roll back Vercel to last good deployment
2. Confirm Supabase project is reachable (Dashboard)
3. If data corruption suspected, stop new orders and assess
4. Run `verify:e2e` + `verify:security` on staging before re-promoting
5. Document root cause and whether a forward migration is needed

---

## Backup / PITR notes

### Supabase managed backups

- **Free tier:** Daily backups (retention per Supabase plan docs)
- **Pro and above:** Point-in-Time Recovery (PITR) available — enable in Supabase Dashboard → Settings → Database

**Before applying migrations to production:**

1. Confirm backup / PITR status in Supabase Dashboard
2. Note the current migration state (`schema_migrations` table or Dashboard history)
3. Apply migrations during a low-traffic window when possible

### Manual export (optional)

For critical pre-migration snapshots:

- Supabase Dashboard → Database → Backups (plan-dependent)
- Or `pg_dump` via Supabase connection string (requires direct DB access)

### What is not backed up by app rollback

- Orders, stock levels, and auth users live in Supabase — Vercel rollback does not affect them
- Storage objects in `delivery-proofs` bucket are independent of Vercel

---

## Related documentation

| Doc | Purpose |
|-----|---------|
| `STAGING_DEPLOYMENT_CHECKLIST.md` | Staging deploy walkthrough |
| `SECURITY_NOTES.md` | Keys, RLS, storage policies |
| `README.md` | Local setup and verification scripts |
