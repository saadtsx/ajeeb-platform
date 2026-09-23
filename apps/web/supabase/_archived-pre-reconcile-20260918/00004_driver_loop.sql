-- Driver MVP: delivery status flow, driver assignment, RLS, storage

-- Order statuses for driver flow
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'driver_assigned';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'picked_up';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'on_the_way';

-- Delivery lifecycle status
DO $$ BEGIN
  CREATE TYPE public.delivery_status AS ENUM (
    'assigned',
    'arrived_at_store',
    'picked_up',
    'arrived_at_customer',
    'delivered',
    'failed_delivery'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Merchant ↔ driver link (merchant-owned drivers + admin-approved platform drivers)
CREATE TABLE IF NOT EXISTS public.merchant_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, driver_id)
);

CREATE INDEX IF NOT EXISTS merchant_drivers_merchant_id_idx ON public.merchant_drivers(merchant_id);
CREATE INDEX IF NOT EXISTS merchant_drivers_driver_id_idx ON public.merchant_drivers(driver_id);

-- Platform drivers any merchant can assign (admin-approved)
ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS approved_for_all_merchants BOOLEAN NOT NULL DEFAULT false;

-- Order driver reference (denormalized for quick lookup)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS driver_id UUID REFERENCES public.drivers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_driver_id_idx ON public.orders(driver_id);

-- Delivery tracking fields
ALTER TABLE public.deliveries
  ADD COLUMN IF NOT EXISTS status public.delivery_status NOT NULL DEFAULT 'assigned',
  ADD COLUMN IF NOT EXISTS proof_image_url TEXT,
  ADD COLUMN IF NOT EXISTS arrived_at_store_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS arrived_at_customer_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failure_note TEXT;

CREATE INDEX IF NOT EXISTS deliveries_status_idx ON public.deliveries(status);

-- Coordinates helper for maps navigation
CREATE OR REPLACE FUNCTION public.get_merchant_coordinates(p_merchant_id UUID)
RETURNS TABLE (lat DOUBLE PRECISION, lng DOUBLE PRECISION)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    ST_Y(m.location::geometry) AS lat,
    ST_X(m.location::geometry) AS lng
  FROM public.merchants m
  WHERE m.id = p_merchant_id;
$$;

CREATE OR REPLACE FUNCTION public.get_order_delivery_coordinates(p_order_id UUID)
RETURNS TABLE (lat DOUBLE PRECISION, lng DOUBLE PRECISION)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    COALESCE(
      ST_Y(o.delivery_location::geometry),
      ST_Y(ca.location::geometry)
    ) AS lat,
    COALESCE(
      ST_X(o.delivery_location::geometry),
      ST_X(ca.location::geometry)
    ) AS lng
  FROM public.orders o
  LEFT JOIN public.customer_addresses ca ON ca.id = o.delivery_address_id
  WHERE o.id = p_order_id;
$$;

-- In-app notification helper (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.insert_notification(
  p_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.notifications (user_id, channel, title, body, data)
  VALUES (p_user_id, 'in_app', p_title, p_body, p_data)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- RLS: merchant_drivers
ALTER TABLE public.merchant_drivers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS merchant_drivers_merchant_read ON public.merchant_drivers;
CREATE POLICY merchant_drivers_merchant_read ON public.merchant_drivers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

-- RLS: drivers
DROP POLICY IF EXISTS drivers_select_own ON public.drivers;
CREATE POLICY drivers_select_own ON public.drivers FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS drivers_merchant_read ON public.drivers;
CREATE POLICY drivers_merchant_read ON public.drivers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      WHERE md.driver_id = drivers.id AND m.owner_user_id = auth.uid()
    )
    OR approved_for_all_merchants = true
  );

DROP POLICY IF EXISTS drivers_admin_all ON public.drivers;
CREATE POLICY drivers_admin_all ON public.drivers FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- RLS: deliveries
DROP POLICY IF EXISTS deliveries_driver_select ON public.deliveries;
CREATE POLICY deliveries_driver_select ON public.deliveries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS deliveries_driver_update ON public.deliveries;
CREATE POLICY deliveries_driver_update ON public.deliveries FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS deliveries_merchant_select ON public.deliveries;
CREATE POLICY deliveries_merchant_select ON public.deliveries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS deliveries_merchant_insert ON public.deliveries;
CREATE POLICY deliveries_merchant_insert ON public.deliveries FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS deliveries_merchant_update ON public.deliveries;
CREATE POLICY deliveries_merchant_update ON public.deliveries FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  );

-- RLS: delivery_proofs
DROP POLICY IF EXISTS delivery_proofs_driver_select ON public.delivery_proofs;
CREATE POLICY delivery_proofs_driver_select ON public.delivery_proofs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS delivery_proofs_driver_insert ON public.delivery_proofs;
CREATE POLICY delivery_proofs_driver_insert ON public.delivery_proofs FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS delivery_proofs_merchant_select ON public.delivery_proofs;
CREATE POLICY delivery_proofs_merchant_select ON public.delivery_proofs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.deliveries del
      JOIN public.orders o ON o.id = del.order_id
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE del.id = delivery_id AND m.owner_user_id = auth.uid()
    )
  );

-- Orders: driver sees assigned orders
DROP POLICY IF EXISTS orders_driver_select ON public.orders;
CREATE POLICY orders_driver_select ON public.orders FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = orders.driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS orders_driver_update ON public.orders;
CREATE POLICY orders_driver_update ON public.orders FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = orders.driver_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = orders.driver_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS orders_merchant_driver_assign ON public.orders;
CREATE POLICY orders_merchant_driver_assign ON public.orders FOR UPDATE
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

-- Notifications insert via RPC only; allow read own (existing)

CREATE OR REPLACE FUNCTION public.set_order_delivery_location(
  p_order_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  UPDATE public.orders
  SET delivery_location = public.make_geography_point(p_lat, p_lng)
  WHERE id = p_order_id AND customer_id = auth.uid();
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_merchant_coordinates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_delivery_coordinates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_order_delivery_location(uuid, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.insert_notification(uuid, text, text, jsonb) TO authenticated;

-- Storage bucket for delivery proofs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'delivery-proofs',
  'delivery-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS delivery_proofs_storage_insert ON storage.objects;
CREATE POLICY delivery_proofs_storage_insert ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'delivery-proofs'
    AND EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS delivery_proofs_storage_select ON storage.objects;
DROP POLICY IF EXISTS delivery_proofs_storage_driver_select ON storage.objects;
CREATE POLICY delivery_proofs_storage_driver_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND EXISTS (
      SELECT 1 FROM public.deliveries del
      JOIN public.drivers d ON d.id = del.driver_id
      WHERE d.user_id = auth.uid() AND del.proof_image_url = name
    )
  );

DROP POLICY IF EXISTS delivery_proofs_storage_merchant_select ON storage.objects;
CREATE POLICY delivery_proofs_storage_merchant_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'delivery-proofs'
    AND EXISTS (
      SELECT 1 FROM public.deliveries del
      JOIN public.orders o ON o.id = del.order_id
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE del.proof_image_url = name AND m.owner_user_id = auth.uid()
    )
  );
