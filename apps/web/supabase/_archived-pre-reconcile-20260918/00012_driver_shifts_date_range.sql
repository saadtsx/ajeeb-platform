-- Add an optional date range to driver shifts so a shift can span "date from"
-- to "date to" with a daily time window. Purely additive; existing rows and
-- the legacy day_of_week / shift_date columns are untouched.

ALTER TABLE public.driver_shifts ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE public.driver_shifts ADD COLUMN IF NOT EXISTS end_date DATE;

CREATE INDEX IF NOT EXISTS driver_shifts_range_idx
  ON public.driver_shifts(driver_id, start_date, end_date);
