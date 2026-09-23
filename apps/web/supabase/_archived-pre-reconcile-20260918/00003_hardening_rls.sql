-- Idempotent RLS hardening + policy fixes (safe to re-run after 00001/00002)

-- Merchant hours read (00002 lacked DROP IF EXISTS)
DROP POLICY IF EXISTS merchant_hours_public_read ON public.merchant_hours;
CREATE POLICY merchant_hours_public_read ON public.merchant_hours FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND (m.status = 'active' OR m.owner_user_id = auth.uid())
    )
  );

-- Orders policies (idempotent re-create)
DROP POLICY IF EXISTS orders_customer_insert ON public.orders;
CREATE POLICY orders_customer_insert ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS orders_merchant_update ON public.orders;
CREATE POLICY orders_merchant_update ON public.orders FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_items_customer_select ON public.order_items;
CREATE POLICY order_items_customer_select ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_items_merchant_select ON public.order_items;
CREATE POLICY order_items_merchant_select ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_items_customer_insert ON public.order_items;
CREATE POLICY order_items_customer_insert ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_status_history_select ON public.order_status_history;
CREATE POLICY order_status_history_select ON public.order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;
CREATE POLICY order_status_history_insert ON public.order_status_history FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS users_insert_own ON public.users;
CREATE POLICY users_insert_own ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS users_merchant_read_order_customers ON public.users;
CREATE POLICY users_merchant_read_order_customers ON public.users FOR SELECT
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.customer_id = users.id AND m.owner_user_id = auth.uid()
    )
  );

-- Merchants: owners can read their store even when pending
DROP POLICY IF EXISTS merchants_owner_read ON public.merchants;
CREATE POLICY merchants_owner_read ON public.merchants FOR SELECT
  USING (owner_user_id = auth.uid());

-- Merchant products: owner can manage their catalog (MVP merchant dashboard)
DROP POLICY IF EXISTS merchant_products_owner_all ON public.merchant_products;
CREATE POLICY merchant_products_owner_all ON public.merchant_products FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

-- RPC execute for authenticated clients
GRANT EXECUTE ON FUNCTION public.make_geography_point(double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_merchant_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_within_merchant_radius(uuid, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_address_coordinates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_nearby_merchants(double precision, double precision, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.insert_customer_address(text, text, text, double precision, double precision, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_default_address(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_addresses() TO authenticated;
