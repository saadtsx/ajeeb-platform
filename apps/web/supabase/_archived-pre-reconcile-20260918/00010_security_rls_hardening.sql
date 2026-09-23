-- Production security hardening: block self role escalation, align public browse visibility

-- ---------------------------------------------------------------------------
-- users: prevent authenticated self-promotion via REST/API
-- Legitimate role changes remain via SECURITY DEFINER RPCs (create_merchant_store)
-- and service-role seeds — they bypass RLS.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (
      SELECT u.role FROM public.users AS u WHERE u.id = auth.uid()
    )
  );

DROP POLICY IF EXISTS users_insert_own ON public.users;
CREATE POLICY users_insert_own ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'customer');

-- ---------------------------------------------------------------------------
-- merchants: public browse matches get_nearby_merchants contract
-- (active + subscription-active). Owners retain access via merchants_owner_read.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS merchants_public_read ON public.merchants;
CREATE POLICY merchants_public_read ON public.merchants FOR SELECT
  USING (
    (status = 'active' AND is_subscription_active = true)
    OR owner_user_id = auth.uid()
  );

DROP POLICY IF EXISTS merchant_hours_public_read ON public.merchant_hours;
CREATE POLICY merchant_hours_public_read ON public.merchant_hours FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id
        AND (
          (m.status = 'active' AND m.is_subscription_active = true)
          OR m.owner_user_id = auth.uid()
        )
    )
  );

-- ---------------------------------------------------------------------------
-- merchant_products: public read only available items from eligible merchants
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS merchant_products_public_read ON public.merchant_products;
CREATE POLICY merchant_products_public_read ON public.merchant_products FOR SELECT
  USING (
    is_available = true
    AND EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id
        AND m.status = 'active'
        AND m.is_subscription_active = true
    )
  );
