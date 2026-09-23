-- Optional reason a driver gives when they manually go offline (e.g. prayer,
-- lunch, short break, or custom text). Cleared when they come back online.
-- Purely additive.

ALTER TABLE public.drivers ADD COLUMN IF NOT EXISTS unavailable_reason TEXT;
