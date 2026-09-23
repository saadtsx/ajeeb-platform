-- Break infinite RLS recursion on public.users.
-- users_admin_select and users_update_own queried public.users from a policy
-- on the same table. After 00025 enabled RLS, every profile SELECT/UPDATE
-- (including login sync) re-entered those policies until Postgres aborted.
--
-- SECURITY DEFINER helper reads role without RLS. Role immutability stays
-- on the BEFORE UPDATE trigger from 00011.

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

DROP POLICY IF EXISTS users_admin_select ON public.users;
CREATE POLICY users_admin_select ON public.users FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.guard_users_role_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('app.allow_role_change', true) = 'true' THEN
      RETURN NEW;
    END IF;

    IF public.current_user_role() = 'admin' THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'cannot_change_role';
  END IF;

  RETURN NEW;
END;
$$;
