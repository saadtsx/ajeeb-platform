-- Security: enforce RLS on public.drivers.
-- Policies (drivers_select_own, drivers_merchant_read, drivers_admin_all) were
-- defined in 00004_driver_loop.sql and RLS was first enabled in
-- 00001_initial_schema.sql. No later migration disables it; live drift left RLS
-- off while policies and grants remained, allowing authenticated clients to
-- read driver rows without matching policy checks.
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
