# Ajeeb MVP — Client Demo Checklist

Use before Abdullah/Ahmed demo. Check each item live on http://localhost:3000 (or deployed URL).

**Setup:** migrations `00001`–`00014` (`00012` before app deploy; `00013` for Realtime; `00014` for failed-delivery status), `seed:demo-users`, `seed.sql`, Confirm email disabled.

**Before demo:**

```bash
npm run reset:demo-orders
npm run verify:e2e   # optional
```

## Accounts quick reference

- Customer: `customer@ajeeb.test` / `Customer@123`
- Merchant (Al Olaya): `merchant1@ajeeb.test` / `Merchant@123`
- Driver: `driver1@ajeeb.test` / `Driver@123`
- Demo coords: `24.7136`, `46.6753`

---

## Customer

- [ ] Login redirects correctly; role = customer
- [ ] **Customer location** — `/ar/select-location`, Home address or demo coords persist
- [ ] **Radius stores** — `/ar/stores` shows exactly 2 stores; Far East hidden
- [ ] Store cards show distance, ETA, delivery fee, min order
- [ ] Al Olaya products load; Rice + Milk added to cart
- [ ] **Cart** — single merchant, correct totals
- [ ] **Checkout** — COD/POS disclaimer + invoice POS text
- [ ] Order placed; detail shows timeline **placed**

## Merchant

- [ ] Login as merchant1; `/ar/merchant/orders` shows customer order
- [ ] **Merchant accept** — Accept → Preparing → Ready for pickup
- [ ] Each status appears in order history
- [ ] **Driver assignment** — assign driver1; order → `driver_assigned`
- [ ] After delivery: order shows **delivered**
- [ ] **Delivery proof** visible or link works on merchant order detail

## Driver

- [ ] Login as driver1; `/ar/driver/orders` shows assigned order
- [ ] Arrived at store → Picked up → Arrived at customer
- [ ] **Proof upload** — image uploads successfully
- [ ] **Driver delivery** — Mark delivered after proof
- [ ] No RLS errors in UI

## Customer (again)

- [ ] **Customer delivered timeline** — full chain through `delivered`

## Security smoke (optional)

- [ ] `npm run verify:e2e` passes (or manual: merchant2 cannot see merchant1 order)
- [ ] No `SUPABASE_SERVICE_ROLE_KEY` in browser devtools / client bundle

## Build

- [ ] `npm run build` succeeds

---

**Demo ready when all critical path boxes are checked.**
