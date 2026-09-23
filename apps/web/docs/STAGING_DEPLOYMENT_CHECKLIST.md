# Staging Deployment Checklist

Use this before deploying Ajeeb to Vercel staging and running the Abdullah/Ahmed demo.

See also **`OPS_RUNBOOK.md`** for rollback, backup, and production operations.

---

## Critical: migration before app

**Apply all Supabase migrations before deploying the app.**

Checkout depends on `00012_place_customer_order.sql` (`place_customer_order` RPC). Failed-delivery order status depends on `00014_delivery_failed_order_status.sql`. Deploying the app first will break order placement or delivery-failure updates.

```
Supabase migrations (00001 → 00014) → Vercel env → Deploy app → Verify
```

---

## 1. Supabase project

- [ ] PostGIS enabled (`extensions` schema)
- [ ] Migrations applied **in order**:
  1. `00001_initial_schema.sql`
  2. `00002_customer_order_loop.sql`
  3. `00003_hardening_rls.sql`
  4. `00004_driver_loop.sql`
  5. `00005_driver_order_status_history_rls.sql`
  6. `00006_public_product_visibility.sql`
  7. `00007_admin_read_policies.sql`
  8. `00008_merchant_onboarding.sql`
  9. `00009_admin_subscription_write_policies.sql`
  10. `00010_security_rls_hardening.sql`
  11. `00011_users_role_guard_trigger.sql`
  12. `00012_place_customer_order.sql`
  13. `00013_realtime_publication.sql` — Realtime on `orders`, `order_status_history`, `deliveries`
  14. `00014_delivery_failed_order_status.sql` — `delivery_failed` order status (driver failed delivery)
- [ ] `delivery-proofs` storage bucket exists (created by `00004`)
- [ ] **Realtime:** included via migration `00013` (no manual step on new environments)
- [ ] **Legacy only:** if `00013` was never applied, run `npm run enable:realtime` and apply the printed SQL in SQL Editor
- [ ] Auth users: `npm run seed:demo-users` (or manual Auth dashboard)
- [ ] Catalog: run `supabase/seed.sql` in SQL Editor
- [ ] **Authentication → Providers → Email → Confirm email: OFF**

---

## 2. Vercel environment variables

Set in **Project → Settings → Environment Variables** (Production + Preview for staging):

| Variable | Exposure | Required |
|----------|----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Client | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client | Yes |
| `NEXT_PUBLIC_APP_URL` | Client | Yes — e.g. `https://ajeeb-staging.vercel.app` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server / scripts only** | Yes for verify/seed scripts — never prefix with `NEXT_PUBLIC_` |

**Do not** add `SUPABASE_SERVICE_ROLE_KEY` to any client-exposed variable.

The runtime app uses authenticated user sessions with the **anon key** and **RLS**. `SUPABASE_SERVICE_ROLE_KEY` is for operational scripts only (`seed:demo-users`, `reset:demo-orders`, verify scripts).

---

## 3. Supabase env alignment

Ensure Vercel `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` match the same Supabase project where migrations and seed were applied.

---

## 4. Service role key warning

- Store only in `.env.local` (local), Vercel server env (staging/prod), and local scripts.
- **Rotate** if the key was pasted in chat, email, or a screenshot.
- Never import `lib/supabase/admin.ts` from client components.

---

## 5. Pre-deploy commands (local, against staging DB)

```bash
cd apps/web
npm ci
npm run typecheck
npm run lint
npm run build
```

GitHub Actions runs the same checks on pull requests and pushes to `main`.

---

## 6. Deploy

```bash
# From repo root — Vercel CLI or Git integration
vercel --prod   # or push to main / staging branch
```

**Deploy only after** migrations `00001`–`00014` are applied.

---

## 7. Post-deploy verification

### Health endpoint

```bash
curl -fsS "${NEXT_PUBLIC_APP_URL}/api/health"
```

- [ ] Returns **HTTP 200** with `"status": "ok"` and `"checks": { "app": "ok", "supabase": "ok" }`
- [ ] If **HTTP 503**, verify Vercel `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` match the project where migrations were applied

---

Run from `apps/web` with `.env.local` pointing at the staging Supabase project.

`verify:e2e` creates a test order and mutates stock — safe for staging, not for production with live data.

```bash
cd apps/web
npm run reset:demo-orders      # optional — clear prior demo orders + proofs
npm run verify:e2e             # order lifecycle + stock integrity (31 checks)
npm run verify:security        # role-escalation regression (6 checks)
npm run verify:realtime        # live order updates (5 checks)
```

For a **clean live UI demo** after `verify:e2e`, run `reset:demo-orders` again, then walk through the flow manually in the browser.

### Manual smoke

- [ ] Open `NEXT_PUBLIC_APP_URL` → redirects to `/ar`
- [ ] Login `customer@ajeeb.test` works without email confirmation
- [ ] `/ar/stores` shows 2 nearby stores at demo coordinates
- [ ] Merchant inbox shows new order (live via Realtime when `00013` is applied)

---

## 8. Seed order summary

1. Apply migrations `00001` → `00014` on Supabase
2. `npm run seed:demo-users`
3. Run `supabase/seed.sql`
4. Disable Confirm email in Auth
5. Set Vercel environment variables
6. Deploy app
7. `npm run verify:e2e` + `verify:security` + `verify:realtime`

**Legacy:** Step 1 can use `npm run enable:realtime` instead of `00013` only on environments that predate that migration.

---

## 9. Demo accounts (not production)

| Email | Password |
|-------|----------|
| customer@ajeeb.test | Customer@123 |
| merchant1@ajeeb.test | Merchant@123 |
| driver1@ajeeb.test | Driver@123 |

See `docs/FULL_E2E_DEMO_SCRIPT.md` for the live walkthrough.
