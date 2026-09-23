-- Track when a driver manually goes offline so the app can auto-clear stale
-- manual-off state at the next Saudi calendar day and fall back to shift rules.

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS manual_off_since TIMESTAMPTZ;

-- Best-effort backfill for drivers already stuck offline (e.g. forgot to come back online).
UPDATE public.drivers
SET manual_off_since = updated_at
WHERE is_available = false
  AND manual_off_since IS NULL;
