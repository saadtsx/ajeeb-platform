# Ajeeb MVP — Client Demo Script

Founder-friendly guide for Abdullah/Ahmed. Arabic routes: `/ar/…` · English: `/en/…`.

---

## 2-minute demo flow (talk track)

| Step | Who | What to show | What it proves |
|------|-----|--------------|----------------|
| 1 | Customer | Login → pick **Home** location → **2 stores** nearby | Hyperlocal discovery + radius |
| 2 | Customer | Al Olaya → Rice + Milk → checkout → **place order** | Real catalog, cart, COD/POS checkout |
| 3 | Merchant | Accept → Preparing → Ready → **assign driver** | Merchant ops + invoice stays on merchant POS |
| 4 | Driver | Delivery steps → **upload proof photo** → delivered | Fulfillment + proof of delivery |
| 5 | Customer | Order timeline → **Delivered** | End-to-end trust loop for customer |

**Commercial message:** Ajeeb connects neighborhood stores to nearby customers with merchant-controlled pricing, cash/POS at delivery, and verified delivery — without Ajeeb holding payment or issuing tax invoices.

---

## Before you start

```bash
cd apps/web
npm run dev
```

**Pre-demo cleanup (recommended):**

```bash
npm run reset:demo-orders
```

**Smoke test (optional):**

```bash
npm run verify:e2e
```

### Prerequisites

- Migrations `00001`–`00014` on Supabase — apply **`00012` before app deploy**; **`00013`** for Realtime; **`00014`** for `delivery_failed` (or legacy `npm run enable:realtime` on environments that predate `00013`)
- `npm run seed:demo-users` + `supabase/seed.sql`
- Supabase Auth → Email → **Confirm email disabled**
- `.env.local` with Supabase URL, anon key, service role (scripts only)

### Demo accounts

| Email | Password | Role |
|-------|----------|------|
| customer@ajeeb.test | Customer@123 | Customer |
| merchant1@ajeeb.test | Merchant@123 | Al Olaya Baqala |
| merchant2@ajeeb.test | Merchant@123 | North Riyadh Grocery |
| merchant3@ajeeb.test | Merchant@123 | Far East (outside radius) |
| driver1@ajeeb.test | Driver@123 | Driver for Al Olaya |

**Demo coordinates:** `24.7136`, `46.6753` (Al Olaya, Riyadh)

---

## Step-by-step (browser)

### 1. Customer login

- Go to `/ar/auth/login`
- `customer@ajeeb.test` / `Customer@123`
- **Say:** “Customer signs in; profile syncs to our database with role and address.”

### 2. Location & radius

- `/ar/select-location` → select **Home** (seeded address)
- `/ar/stores`
- **Show:** Exactly **2** stores. **Far East Market** is hidden (outside 10 km radius).
- **Say:** “We only show stores that can actually deliver to this GPS point — distance, ETA, fee, and minimum order on each card.”

### 3. Cart & checkout

- Open **Al Olaya Baqala** → add **Rice** + **Milk**
- Cart → Checkout
- **Show disclaimers:**
  - Cash / POS on delivery — Ajeeb does not collect payment
  - **“Official invoice is provided by the merchant from their own POS system.”**
- Place order → order detail with timeline **placed**
- **Say:** “Payment and official invoice stay with the merchant’s POS — Ajeeb is the marketplace layer.”

### 4. Merchant accepts & assigns driver

- Log out → `merchant1@ajeeb.test` / `Merchant@123`
- `/ar/merchant/orders` → open the order
- **Accept** → **Preparing** → **Ready for pickup**
- **Assign driver** → Demo Driver (driver1)
- **Say:** “Merchant runs their own kitchen flow; when ready, they assign a linked driver.”

### 5. Driver delivery + proof

- Log out → `driver1@ajeeb.test` / `Driver@123`
- `/ar/driver/orders` → open order
- Arrived at store → Picked up → Arrived at customer
- **Upload proof image** (JPEG/PNG) — required before “Mark delivered”
- Mark delivered
- **Say:** “Driver captures proof of delivery in our private storage — merchant and ops can verify.”

### 6. Customer delivered timeline

- Log in as customer → same order
- Timeline: placed → accepted → preparing → ready_for_pickup → driver_assigned → picked_up → on_the_way → **delivered**
- **Say:** “Customer sees the full journey without calling the store.”

### 7. Merchant completion

- Merchant1 → order shows **Delivered** + proof image on detail
- **Say:** “Merchant closes the loop with delivery confirmation.”

---

## What this proves commercially

1. **Hyperlocal demand** — radius-based store list, not a flat catalog.
2. **Merchant sovereignty** — own products, prices, POS invoice, cash/POS collection.
3. **Operational loop** — order → accept → prepare → assign → deliver → proof.
4. **Trust & compliance** — RLS isolates accounts; delivery proof stored securely.
5. **Saudi-ready UX** — Arabic-first, mobile layout, Riyadh demo data.

---

## Common issues

| Issue | Fix |
|-------|-----|
| Login fails | Disable Confirm email in Supabase Auth |
| No stores | Set location to Home / demo coordinates |
| Driver status not in timeline | Apply migration `00005` |
| Proof upload fails | Use JPEG/PNG; not text files |
| Stale demo orders | `npm run reset:demo-orders` |

---

## Related docs

- `docs/CLIENT_DEMO_CHECKLIST.md` — checkbox list
- `docs/STAGING_DEPLOYMENT_CHECKLIST.md` — Vercel + Supabase deploy
- `docs/SECURITY_NOTES.md` — keys, RLS, storage
