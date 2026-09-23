# Ajeeb (Claude Code)

Customer PWA lives in `apps/web`.

```bash
cd apps/web
npm run dev
```

http://localhost:3000/en

## Homepage (current)

Must include:

- `HomepageMobileFoldChrome`
- `/images/home/hero-ramadan-campaign.png`
- “Ramadan is better with your baqala”
- “Your neighborhood baqala closer than ever”

If the hero says “Your nearby baqala, online”, that is the **old** homepage. Do not ship it.

## Do not

- Apply migration `00041_place_customer_order_repair.sql` unless the team explicitly asks.
- Rewrite checkout / `place_customer_order` / RLS without a live P0/P1.
- Add a parent CheckoutAttempt table.
- Open a PR from a stale worktree that is behind `main` — rebase/three-way onto current `main` first. `main` already has multi-vendor cart (PR #88), unified auth (PR #89), and shop types (`00046`).
