# Migration history reconciliation — 2026-09-18

## What was wrong

This folder held 67 files versioned `00001`–`00053`, several with **colliding
version numbers** (00010, 00011, 00012, 00013, 00014, 00020, 00024, 00047,
00048, 00049, 00050, 00051, 00052, 00053 each existed twice — almost
certainly from two branches independently guessing the next free number).

None of those 67 files match what is actually applied to the live database.
`supabase migration list` shows the live project has **41 real applied
migrations**, all named by timestamp, none of which exist as local files
here:

```
20260601113302  20260601113315  20260601113326  20260601113346  20260601113400
20260601115147  20260601121452  20260603075642  20260603075759  20260603075811
20260603093923  20260608204217  20260608204501  20260608204638  20260609145009
20260609145037  20260609145111  20260609145119  20260609145202  20260609145210
20260609145212  20260609145219  20260609145225  20260609145229  20260609145652
20260609222313  20260610201910  20260617170126  20260625060653  20260625124226
20260625124514  20260630142850  20260730001407  20260911005744  20260911012551
20260911012701  20260911021001  20260911114356  20260911122654  20260911124003
20260911131613
```

## What was done

- All 67 original files were archived (not deleted) to
  `supabase/_archived-pre-reconcile-20260918/` for reference — they may
  still describe intent even though their version numbers don't match
  live reality.
- This folder was cleared of those stale/colliding files.
- A full, read-only snapshot of the actual live schema (all 24 tables,
  columns, constraints, indexes, RLS policies, and functions) was pulled
  via the Supabase Management API and written to
  `supabase/LIVE_SCHEMA_REFERENCE.sql` — **reference only, not a migration,
  do not apply it anywhere.**

## What was deliberately NOT done

The CLI's own `migration list` conflict resolver suggests running
`supabase migration repair` to mark all 67 old local versions as
`applied` and all 41 real remote versions as `reverted`. **That was not
run.** Blindly doing that would make the remote's migration-history
bookkeeping claim things that aren't true — the archived local files were
written against an assumed/earlier schema state, not verified to match
what's actually live now. If their SQL doesn't match reality and someone
later trusts that false "applied" record, a future migration could
silently conflict with real production tables (some of which, like
`order_messages`, are already in active use with real data).

A verified reconciliation needs `supabase db pull` with the `migra`
diff engine, which requires a running Docker daemon (unavailable in the
environment this reconciliation was done from — Docker Desktop was
installed but the daemon wasn't running, and starting it wasn't
completed before this was written). Whoever has Docker running should:

```bash
supabase db pull --schema public
```

That will generate an accurate baseline migration AND safely update the
remote's migration-history table to match reality — the correct way to
close this out permanently. Until then, treat this repo's migration
history as informational only; don't run `supabase db push` from this
project without redoing that step first.

## Going forward

Any new migration should use a real timestamp version (`YYYYMMDDHHMMSS`),
not a hand-picked sequential number — that's what caused the collisions
in the first place when multiple people worked in parallel.
