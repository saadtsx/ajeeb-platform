# Ajeeb · neighbourhood delivery

A customer orders groceries from a Saudi corner shop. The merchant prepares the order, a driver picks it up, and all three need to see the same status when a phone reconnects.

[Order replay CI](https://github.com/saadtsx/ajeeb-platform/actions/workflows/orders.yml) · [Recorded run](apps/web/docs/order-replay.json) · [Test source](apps/web/lib/realtime/orders.postgres.test.ts) · [Reconciliation code](apps/web/lib/realtime/reconcile.ts)

## Can a delivered order go backwards?

```mermaid
sequenceDiagram
    participant Phone
    participant API
    participant Live as Order channel
    Phone->>API: Refresh order list
    Live-->>Phone: Delivered · 10:00
    API-->>Phone: Out for delivery · 09:58
    Note over Phone: Keep the 10:00 update
```

A refresh started while a driver was on the way. A newer delivery notification arrived first. The old refresh could then overwrite the delivered status and bring back a customer action prompt. [Two regression tests](apps/web/lib/realtime/reconcile.test.ts) caught the overwrite and a second case where JavaScript rounded two updates to the same millisecond.

The order list now carries the database update time from the first render through reconnect. The list and detail views compare timestamps down to PostgreSQL microseconds before applying older data. This assumes the database advances the timestamp. Equal timestamps still use arrival order.

| Local PostgreSQL 17 replay | Observed |
| --- | ---: |
| Synthetic carts with matching SQL and TypeScript checkout identities | 500 / 500 |
| Notifications received before and after disconnect | 1,000 |
| Missed statuses recovered from the reconnect query | 500 / 500 |
| Duplicate and late rows injected after delivery | 500 each |
| Orders still marked delivered after replay | 500 / 500 |

The harness uses a temporary table, a session-local copy of the checkout fingerprint function and two local database connections. PostgreSQL LISTEN/NOTIFY carries the synthetic events into the application's merge code. Hosted Supabase subscriptions, user permissions and the full checkout transaction are outside this test.

To reproduce, run `npm ci` in `apps/web` with Node 24. Set `AJEEB_TEST_DATABASE_URL` to a local PostgreSQL test database, then run `npm run test:orders`. Set `AJEEB_REPORT=replay.json` to save the measurements. No application accounts are needed.

## What's inside

- **Customer PWA** (Next.js 15, React 19, TypeScript, Tailwind) — mobile-first, Arabic/RTL + English, category → baqala discovery, multi-baqala cart, idempotent checkout, live order tracking.
- **Merchant dashboard** — onboarding (category + shop types), catalog and stock, delivery settings/radius, order handling, driver management, readiness checks.
- **Driver app** — assigned orders, shifts, delivery status updates.
- **Backend** — Supabase Postgres with Row Level Security, SECURITY DEFINER RPCs for order placement, PostGIS serviceability/radius logic, Supabase Realtime for live order/status sync with reconciliation on reconnect.

## Run locally

```bash
cd apps/web
cp .env.example .env.local   # fill in your own Supabase project values
npm install
npm run dev                  # http://localhost:3000/en
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

Database schema reference: `apps/web/supabase/LIVE_SCHEMA_REFERENCE.sql`.

Secrets are never committed — provide your own `.env.local`.
