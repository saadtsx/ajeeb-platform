-- Admin read access + merchant owner updates + subscription visibility (RLS-safe)

-- Merchants: owners can update their store settings
CREATE POLICY merchants_owner_update ON public.merchants FOR UPDATE
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- Merchants: admin can read all + update status for approval workflow
CREATE POLICY merchants_admin_select ON public.merchants FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

CREATE POLICY merchants_admin_update ON public.merchants FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Orders: admin platform monitoring (read-only)
CREATE POLICY orders_admin_select ON public.orders FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Order items: admin read for order detail if needed later
CREATE POLICY order_items_admin_select ON public.order_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Deliveries: admin read
CREATE POLICY deliveries_admin_select ON public.deliveries FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Users: admin read for platform metrics
CREATE POLICY users_admin_select ON public.users FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Merchant products: admin catalog oversight
CREATE POLICY merchant_products_admin_select ON public.merchant_products FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Product master: admin sees full catalog including inactive
CREATE POLICY product_master_admin_select ON public.product_master FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Categories: admin sees all categories including inactive
CREATE POLICY categories_admin_select ON public.categories FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Subscriptions: merchant owner + admin read
CREATE POLICY subscriptions_merchant_select ON public.subscriptions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

CREATE POLICY subscriptions_admin_select ON public.subscriptions FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
