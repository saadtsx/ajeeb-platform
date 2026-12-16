# Ajeeb · عجيب

**[Replay a delivery in English or Arabic →](https://saadtsx.github.io/ajeeb-platform/)** &nbsp; · &nbsp; [Test results](docs/report.json) &nbsp; · &nbsp; [CI](https://github.com/saadtsx/ajeeb-platform/actions/workflows/orders.yml)

[![Ajeeb order replay with a Riyadh neighbourhood shop and skyline](docs/cover.png)](https://saadtsx.github.io/ajeeb-platform/)

A customer orders groceries from a Saudi corner shop. The merchant prepares the order, a driver picks it up, and all three need to see the same status when a phone reconnects.

## One delivery, two clocks

Try order **4**. Move the slider to message **5**. A late event puts the driver back on the road in the original timeline. At **6**, the merchant appears to accept the same order twice. Switch to **Control** to see an ordinary retry.

The replay runs the application's [TypeScript merge function](apps/web/lib/realtime/reconcile.ts) in your browser alongside the [previous implementation](https://github.com/saadtsx/ajeeb-platform/blob/16387dc/apps/web/lib/realtime/reconcile.ts). No sign-in, database or customer data is required.

| Synthetic input | Original histories correct | Updated histories correct |
| --- | ---: | ---: |
| Ordered events, identical duplicate | 2,500 / 2,500 | 2,500 / 2,500 |
| Last two events arrive reversed, 1 µs apart | 0 / 2,500 | 2,500 / 2,500 |
| Same acceptance in UTC and Riyadh time | 0 / 2,500 | 2,500 / 2,500 |
| Both faults | 0 / 2,500 | 2,500 / 2,500 |

**What counts as a pass?** Five distinct events in the expected sequence, preserving the first timestamp representation. Each history receives six messages. The [generator](docs/replay.mjs) varies timestamps across 10,000 orders, with equal numbers of four deliberately chosen patterns. These 60,000 messages measure correctness under injected faults. They cannot estimate production failure rates, throughput or concurrent users.

**Why the fix works.** JavaScript dates lose precision below a millisecond. The merge compares epoch milliseconds and the remaining microseconds separately. A set keyed by status and instant collapses equivalent timestamps without a linear search per incoming row. Within an order, identical status and time share one identity and the first note wins. Distinct statuses at exactly the same time still follow arrival order. Resolving that ambiguity requires a sequence number from the server.

**Where a reconnect can happen.** A separate [test](apps/web/lib/realtime/history.test.ts) permutes six messages and splits each permutation between individual live updates and a reconnect snapshot at seven boundaries. That covers 720 × 7 = **5,040** status-sequence checks for one fixture.

### Reproduce with Node 24

```sh
cd apps/web
npm ci
npm test -- lib/realtime/history.test.ts
npm run replay:history
```

CI checks that the browser module and report match the application. After intentional changes, rebuild them with `npm run replay:history -- --write` and review the diff. To preview locally, serve the repository's `docs/` directory over HTTP.

## What happens when the phone misses events entirely?

[Recorded PostgreSQL run](apps/web/docs/order-replay.json) · [Integration test](apps/web/lib/realtime/orders.postgres.test.ts) · [List regression tests](apps/web/lib/realtime/reconcile.test.ts)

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
