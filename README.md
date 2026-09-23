# Ajeeb Platform

Realtime neighborhood-commerce platform for Saudi baqalas (corner stores) — customer, merchant, and driver apps in one codebase. **No AI/LLM in the product**: everything is deterministic, backend-authoritative logic on Supabase/PostgreSQL.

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
