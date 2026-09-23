# Ajeeb Web — Production MVP!!!!

Mobile-first PWA for the Ajeeb Saudi hyperlocal marketplace.

Legacy prototype (`figma-screens/`, `screens/`) remains untouched as design reference.

## Homepage assets

Located in `public/images/home/` and referenced via `lib/home-assets.ts` (never hardcode paths in components):

| File | Purpose |
|---|---|
| `hero-section.png` | Homepage hero visual (groceries + Riyadh skyline) |
| `first-c.png` | Free delivery promo banner |
| `second-c.png` | Support local baqala promo banner |
| `homepage-reference.png` | Design reference ONLY — never render in the UI |

## Stack

- Next.js 15 (App Router)
- TypeScript
- Tailwind CSS
- Supabase (Auth, PostgreSQL + PostGIS, Storage, Realtime)
- next-intl (Arabic default, English)
- Zod + React Hook Form

## Prerequisites

- Node.js 20+
- Supabase project with PostGIS enabled

## Local run

```bash
cd apps/web
cp .env.example .env.local   # if needed
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → redirects to `/ar`.

Fill `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional — required for map picker / autocomplete / Places / reverse geocoding only
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

`SUPABASE_SERVICE_ROLE_KEY` is for **server scripts only** — never expose in the browser.

### Location without Google Maps

- **Use current location** uses the browser `navigator.geolocation` API — no Google key needed.
- **Manual lat/lng** and address text work without a Google key.
- **`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`** is required for the interactive map on `/select-location`, address autocomplete, Places, and reverse geocoding. Without it, the map section shows a fallback message and manual entry remains available.
- **Riyadh preview** (homepage browse when no location is saved) is server-only and is **not** treated as a real delivery location for add-to-cart or checkout.

## Supabase setup

Run migrations **in order** (SQL Editor or `supabase db push`):

1. `supabase/migrations/00001_initial_schema.sql`
2. `supabase/migrations/00002_customer_order_loop.sql`
3. `supabase/migrations/00003_hardening_rls.sql`
4. `supabase/migrations/00004_driver_loop.sql`
5. `supabase/migrations/00005_driver_order_status_history_rls.sql`
6. `supabase/migrations/00006_public_product_visibility.sql`
7. `supabase/migrations/00007_admin_read_policies.sql`
8. `supabase/migrations/00008_merchant_onboarding.sql`
9. `supabase/migrations/00009_admin_subscription_write_policies.sql`
10. `supabase/migrations/00010_security_rls_hardening.sql`
11. `supabase/migrations/00011_users_role_guard_trigger.sql`
12. `supabase/migrations/00012_place_customer_order.sql` — atomic checkout RPC + idempotency
13. `supabase/migrations/00013_realtime_publication.sql` — Realtime on order tables
14. `supabase/migrations/00014_delivery_failed_order_status.sql` — `delivery_failed` order status

**Apply migrations through `00014` before deploying the app.** Checkout requires `00012`; live order updates require `00013`; failed-delivery order status requires `00014`.

### Realtime (included in migrations)

Migration `00013` publishes `orders`, `order_status_history`, and `deliveries` to Supabase Realtime. No separate setup step is needed on new environments.

**Legacy:** If an environment predates `00013`, run `npm run enable:realtime` and apply the printed SQL manually (same content as `00013`).

Verify with `npm run verify:realtime`.

### Auth users

```bash
npm run seed:demo-users
```

Or create users manually in Supabase Auth (disable **Confirm email** for demos).

### Catalog seed

Run `supabase/seed.sql` in the SQL Editor after auth users exist.

### Demo accounts (local / staging only)

These accounts are **development utilities** for demos and E2E smoke tests. Real customers and merchants do **not** need them.

| Email | Password | Role |
|-------|----------|------|
| `customer@ajeeb.test` | `Customer@123` | Customer |
| `merchant1@ajeeb.test` | `Merchant@123` | Merchant (Al Olaya Baqala) |
| `merchant2@ajeeb.test` | `Merchant@123` | Merchant |
| `merchant3@ajeeb.test` | `Merchant@123` | Merchant (outside radius) |
| `driver1@ajeeb.test` | `Driver@123` | Driver |
| `admin@ajeeb.test` | `Admin@123` | Admin |

Demo location: **24.7136**, **46.6753** (Al Olaya, Riyadh).

Create them with `npm run seed:demo-users`. Do **not** run seed scripts on production unless intentional.

## Real user orders

The customer flow uses **real Supabase Auth and Postgres rows** — not frontend mocks.

| Step | Status |
|------|--------|
| Register / sign in at `/[locale]/auth/login` | Works — new users get `role: customer` |
| Save delivery address at `/[locale]/select-location` | Works — `customer_addresses` tied to `auth.uid()` |
| Browse stores by location | Works — `get_nearby_merchants` RPC |
| Checkout → `createOrderAction` | Works — `orders.customer_id = session.id` |
| Merchant inbox / driver delivery / admin monitoring | Works for any real order row; order status updates live via Realtime (`00013`) |

**Real customers** can sign up with any email (phone optional), save an address, and place orders against **active, subscription-active** merchants in range.

**Real merchants** can self-onboard at `/[locale]/become-merchant` (create store → `pending` status). Admin must still approve the store and activate subscription before orders are accepted.

**Do not use** `*@ajeeb.test` passwords in production.

## Demo maintenance (development only)

```bash
# Clear all orders, deliveries, and proof files only — keeps users, merchants, products, addresses
npm run reset:demo-orders

# Optional dry-run
npm run reset:demo-orders -- --dry-run

# API smoke test against demo accounts (creates one order in the database)
npm run verify:e2e          # order lifecycle + stock integrity (31 checks)
npm run verify:security     # role-escalation + public catalog policy regression
npm run verify:realtime     # live postgres_changes on orders (requires migration 00013)
```

**Recommended before a client demo:**

```bash
npm run reset:demo-orders
npm run verify:e2e   # optional smoke test
npm run dev
```

For a clean live UI walkthrough after `verify:e2e`, run `reset:demo-orders` again.

## Staging deploy

See **`docs/STAGING_DEPLOYMENT_CHECKLIST.md`** and **`docs/OPS_RUNBOOK.md`** for full deploy, rollback, and verification steps.

Summary (migration before app):

1. Apply migrations `00001`–`00014` on staging Supabase
2. `seed:demo-users` + `seed.sql`
3. Set Vercel env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `SUPABASE_SERVICE_ROLE_KEY` (operational scripts only — runtime uses anon key + user session + RLS); optionally `NEXT_PUBLIC_SENTRY_DSN` for error monitoring (see `OPS_RUNBOOK.md`)
4. Disable Confirm email in Supabase Auth
5. Deploy app
6. `curl -fsS "${NEXT_PUBLIC_APP_URL}/api/health"` — expect HTTP 200 (`checks.app` and `checks.supabase` both `ok`)
7. Run `verify:e2e`, `verify:security`, and `verify:realtime` against staging DB

**Legacy:** Environments that predate migration `00013` may use `npm run enable:realtime` instead of re-running migrations.

CI (`.github/workflows/ci.yml`) runs `typecheck`, `lint`, and `build` on pull requests and pushes to `main`.

## Key routes

| Area | Path |
|------|------|
| Login | `/ar/auth/login` |
| Select location | `/ar/select-location` |
| Nearby stores | `/ar/stores` |
| Cart / Checkout | `/ar/cart`, `/ar/checkout` |
| Customer orders | `/ar/orders` |
| Merchant inbox | `/ar/merchant/orders` |
| Driver deliveries | `/ar/driver/orders` |

## Build

```bash
npm run build
npm start
```

## Documentation

| Doc | Purpose |
|-----|---------|
| `docs/FULL_E2E_DEMO_SCRIPT.md` | Founder-friendly demo talk track |
| `docs/CLIENT_DEMO_CHECKLIST.md` | Pre-demo checkboxes |
| `docs/STAGING_DEPLOYMENT_CHECKLIST.md` | Vercel + Supabase staging |
| `docs/OPS_RUNBOOK.md` | Deploy order, rollback, backup, post-deploy verify |
| `docs/SECURITY_NOTES.md` | Keys, RLS, storage |

## Project structure

```
apps/web/
  app/[locale]/          # Locale routes + role layouts
  components/            # UI + customer + merchant + driver
  lib/supabase/          # Browser + server clients
  server/actions/        # Server actions
  server/queries/        # Data fetching
  supabase/migrations/   # SQL schema (00001–00014)
  supabase/seed.sql      # Catalog seed
  scripts/               # seed, reset, e2e verify
  docs/                  # Demo + staging + security
  messages/              # ar.json, en.json
```

## Legacy prototype (separate)

```bash
cd ../../figma-screens
node server.js
# http://localhost:8080/home.html
```

## Known limitations (MVP)

- Cash/POS on delivery only — Ajeeb does not collect payment or issue tax invoices.
- Selected browse address uses `localStorage`; checkout uses DB default address.
- No in-app subscription billing — admin activates merchants manually.
- Merchant self-serve onboarding is available at `/become-merchant`; product creation is in the merchant dashboard. Admin approval + subscription activation still required before receiving orders.
- Realtime is configured by migration `00013` on new environments (`enable:realtime` is legacy-only).
- Phone OTP auth not implemented.
- Demo accounts (`*@ajeeb.test`) are for local/staging only — not production credentials.
