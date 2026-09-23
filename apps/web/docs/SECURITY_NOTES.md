# Ajeeb MVP — Security Notes

## Service role key warning

`SUPABASE_SERVICE_ROLE_KEY` bypasses Row Level Security.

### If the key was shared in chat or email

**Rotate it immediately** in Supabase Dashboard → Settings → API → generate a new service role key, then update:

- Local `.env.local`
- Vercel project env (server-only)
- Any CI secrets

Treat the old key as compromised.

### Where the service role key may exist

| Location | OK? |
|----------|-----|
| `.env.local` (local dev) | Yes |
| Vercel env vars (no `NEXT_PUBLIC_` prefix) | Yes |
| `lib/supabase/admin.ts` (server-only) | Yes |
| `scripts/seed-demo-users.mjs`, `scripts/reset-demo-orders.mjs`, `scripts/e2e-api-verify.mjs` | Yes |
| Client components, `NEXT_PUBLIC_*`, browser bundle | **Never** |

Never expose the service role in frontend code, client components, or public env vars.

The anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) is safe for the browser; access is constrained by RLS.

## Demo accounts are not production accounts

Demo emails (`*@ajeeb.test`) use known passwords for staging demos only.

- Do not reuse these credentials in production.
- Do not point production domains at demo Auth users without password rotation.
- For production, use real merchant onboarding and strong unique passwords.

## RLS coverage summary

| Table / area | Policy model |
|--------------|--------------|
| `users` | Own row read/update (profile fields); `role` immutable via `users_role_update_guard` trigger except admin or `create_merchant_store` RPC; insert own row as `customer` only; merchants read customers on their orders |
| `merchants` | Public read `active` + `is_subscription_active`; owner read/update pending stores; admin read/update |
| `merchant_products` | Public read `is_available` from eligible merchants only; merchant owner CRUD |
| `customer_addresses` | Customer owns rows |
| `orders` | Customer own; merchant owns store orders; driver assigned orders |
| `order_items` | Via parent order ownership |
| `order_status_history` | Customer, merchant owner, assigned driver (00005) |
| `deliveries` | Driver assigned; merchant for their orders |
| `delivery_proofs` | Driver insert/select own; merchant select for their orders |
| `merchant_drivers` | Merchant reads own links |
| `drivers` | Driver own row; merchant reads linked drivers |
| `notifications` | User reads own; insert via `insert_notification` RPC |

**Verified isolation:**

- Customer cannot read other customers' orders
- Merchant1 cannot read Merchant2 orders
- Driver1 cannot read unassigned deliveries

## Storage policy summary (`delivery-proofs` bucket)

- **Private bucket** (not public)
- **Allowed MIME:** `image/jpeg`, `image/png`, `image/webp`, `image/heic`
- **Upload:** Authenticated driver linked in `drivers` table (bucket scoped to delivery id paths)
- **Read:** Driver, merchant on that order (signed URLs)
- **No** unrestricted public write
- Proof uploads use `upsert: false` — writes must remain scoped per delivery path; no open bucket upload

`reset-demo-orders.mjs` uses service role only to delete proof files during demo cleanup.

## What must not be exposed in the frontend

- `SUPABASE_SERVICE_ROLE_KEY`
- Raw service-role Supabase client in client bundles
- Other users' orders, addresses, or delivery proofs
- Unapproved / inactive / non-subscription merchant catalog (RLS: `status = active` AND `is_subscription_active`)
- Self role escalation (`users.role` changes only via `create_merchant_store` RPC or service-role seeds)

## Verification commands

```bash
# No service role in client source
rg "SERVICE_ROLE" apps/web --glob "*.{ts,tsx}" --glob "!admin.ts" --glob "!*.mjs"

# After build
rg "SERVICE_ROLE" apps/web/.next || echo "clean"

# API-level RLS + flow
npm run reset:demo-orders
npm run verify:e2e
npm run verify:security
```
