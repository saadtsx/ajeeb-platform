-- Driver shift scheduling (Saudi timezone, UTC+3, no DST).
-- Merchants set shifts for their linked drivers; drivers can add/extend their
-- own shifts (overtime). A driver's "online" status is computed in app code as:
--   is_available (manual toggle, e.g. off for namaz) AND inside an active shift.
-- Drivers with no shifts stay available until a schedule is added.

CREATE TABLE IF NOT EXISTS public.driver_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  day_of_week SMALLINT CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday..6=Saturday (weekly)
  shift_date DATE,                                          -- specific date (monthly/one-off)
  start_time TIME NOT NULL,                                 -- Saudi local time
  end_time TIME NOT NULL,                                   -- Saudi local time
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (day_of_week IS NULL OR shift_date IS NULL) -- weekly XOR specific-date (both null = daily)
);

CREATE INDEX IF NOT EXISTS driver_shifts_driver_id_idx ON public.driver_shifts(driver_id);
CREATE INDEX IF NOT EXISTS driver_shifts_day_idx ON public.driver_shifts(driver_id, day_of_week);
CREATE INDEX IF NOT EXISTS driver_shifts_date_idx ON public.driver_shifts(driver_id, shift_date);

DROP TRIGGER IF EXISTS driver_shifts_updated_at ON public.driver_shifts;
CREATE TRIGGER driver_shifts_updated_at
  BEFORE UPDATE ON public.driver_shifts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.driver_shifts ENABLE ROW LEVEL SECURITY;

-- Driver: full control over own shifts (overtime, online/offline scheduling).
DROP POLICY IF EXISTS driver_shifts_driver_all ON public.driver_shifts;
CREATE POLICY driver_shifts_driver_all ON public.driver_shifts FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_shifts.driver_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_shifts.driver_id AND d.user_id = auth.uid()
    )
  );

-- Merchant: manage shifts for drivers linked to their store.
DROP POLICY IF EXISTS driver_shifts_merchant_select ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_select ON public.driver_shifts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      WHERE md.driver_id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_insert ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_insert ON public.driver_shifts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      WHERE md.driver_id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_update ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_update ON public.driver_shifts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      WHERE md.driver_id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_delete ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_delete ON public.driver_shifts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      WHERE md.driver_id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

-- Admin: full access.
DROP POLICY IF EXISTS driver_shifts_admin_all ON public.driver_shifts;
CREATE POLICY driver_shifts_admin_all ON public.driver_shifts FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
