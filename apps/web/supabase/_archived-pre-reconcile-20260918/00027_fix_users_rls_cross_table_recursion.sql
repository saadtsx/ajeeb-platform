-- Close the remaining users RLS loop that 00026 missed.
-- Postgres ORs every SELECT policy on public.users, including
-- users_merchant_read_order_customers. That policy reads orders/merchants,
-- and those tables' admin policies read public.users again:
--   users -> orders/merchants -> users -> ...
-- Login profile SELECT hits that cycle even after users_admin_select is fixed.
--
-- All role checks go through SECURITY DEFINER helpers so they skip RLS.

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
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.merchant_can_read_customer(p_customer_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.merchants m ON m.id = o.merchant_id
    WHERE o.customer_id = p_customer_id
      AND m.owner_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.merchant_can_read_customer(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merchant_can_read_customer(UUID) TO authenticated, service_role;

DROP POLICY IF EXISTS users_merchant_read_order_customers ON public.users;
CREATE POLICY users_merchant_read_order_customers ON public.users FOR SELECT
  USING (
    auth.uid() = id
    OR public.merchant_can_read_customer(id)
  );

DROP POLICY IF EXISTS users_admin_select ON public.users;
CREATE POLICY users_admin_select ON public.users FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS merchants_admin_select ON public.merchants;
CREATE POLICY merchants_admin_select ON public.merchants FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS merchants_admin_update ON public.merchants;
CREATE POLICY merchants_admin_update ON public.merchants FOR UPDATE
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS orders_admin_select ON public.orders;
CREATE POLICY orders_admin_select ON public.orders FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS order_items_admin_select ON public.order_items;
CREATE POLICY order_items_admin_select ON public.order_items FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS deliveries_admin_select ON public.deliveries;
CREATE POLICY deliveries_admin_select ON public.deliveries FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS merchant_products_admin_select ON public.merchant_products;
CREATE POLICY merchant_products_admin_select ON public.merchant_products FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS product_master_admin_select ON public.product_master;
CREATE POLICY product_master_admin_select ON public.product_master FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS categories_admin_select ON public.categories;
CREATE POLICY categories_admin_select ON public.categories FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS subscriptions_admin_select ON public.subscriptions;
CREATE POLICY subscriptions_admin_select ON public.subscriptions FOR SELECT
  USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS subscriptions_admin_insert ON public.subscriptions;
CREATE POLICY subscriptions_admin_insert ON public.subscriptions FOR INSERT
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS subscriptions_admin_update ON public.subscriptions;
CREATE POLICY subscriptions_admin_update ON public.subscriptions FOR UPDATE
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS drivers_admin_all ON public.drivers;
CREATE POLICY drivers_admin_all ON public.drivers FOR ALL
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS driver_shifts_admin_all ON public.driver_shifts;
CREATE POLICY driver_shifts_admin_all ON public.driver_shifts FOR ALL
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS product_master_merchant_write ON public.product_master;
CREATE POLICY product_master_merchant_write ON public.product_master FOR ALL
  TO authenticated
  USING (public.current_user_role() IN ('merchant', 'admin'))
  WITH CHECK (public.current_user_role() IN ('merchant', 'admin'));

DROP POLICY IF EXISTS categories_merchant_write ON public.categories;
CREATE POLICY categories_merchant_write ON public.categories FOR ALL
  TO authenticated
  USING (public.current_user_role() IN ('merchant', 'admin'))
  WITH CHECK (public.current_user_role() IN ('merchant', 'admin'));
