-- Customer order loop: schema extensions, RLS, geo helpers

-- Order status: add 'placed' for initial history entry
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'placed';

-- Payment method combined label for MVP checkout
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'cash_or_pos_on_delivery';

-- Merchant display / sorting fields
ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 2) NOT NULL DEFAULT 4.50 CHECK (rating >= 0 AND rating <= 5),
  ADD COLUMN IF NOT EXISTS free_delivery_threshold_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_delivery_minutes INT NOT NULL DEFAULT 45;

ALTER TABLE public.merchant_products
  ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'piece';

CREATE INDEX IF NOT EXISTS merchants_category_id_idx ON public.merchants(category_id);

-- Geo helpers
CREATE OR REPLACE FUNCTION public.make_geography_point(
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION
)
RETURNS geography
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;
$$;

CREATE OR REPLACE FUNCTION public.is_merchant_open(p_merchant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM public.merchant_hours mh WHERE mh.merchant_id = p_merchant_id
    ) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.merchant_hours mh
      WHERE mh.merchant_id = p_merchant_id
        AND mh.day_of_week = EXTRACT(DOW FROM (NOW() AT TIME ZONE 'Asia/Riyadh'))::int
        AND mh.is_closed = false
        AND (NOW() AT TIME ZONE 'Asia/Riyadh')::time >= mh.opens_at
        AND (NOW() AT TIME ZONE 'Asia/Riyadh')::time <= mh.closes_at
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_within_merchant_radius(
  p_merchant_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.merchants m
    WHERE m.id = p_merchant_id
      AND m.status = 'active'
      AND ST_DWithin(
        m.location,
        public.make_geography_point(p_lat, p_lng),
        m.service_radius_km * 1000
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_address_coordinates(p_address_id UUID)
RETURNS TABLE (lat DOUBLE PRECISION, lng DOUBLE PRECISION)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    ST_Y(ca.location::geometry) AS lat,
    ST_X(ca.location::geometry) AS lng
  FROM public.customer_addresses ca
  WHERE ca.id = p_address_id
    AND ca.user_id = auth.uid();
$$;

-- Expanded nearby merchants RPC
CREATE OR REPLACE FUNCTION public.get_nearby_merchants(
  user_lat DOUBLE PRECISION,
  user_lng DOUBLE PRECISION,
  max_results INT DEFAULT 50
)
RETURNS TABLE (
  id UUID,
  business_name TEXT,
  business_name_ar TEXT,
  city TEXT,
  category_slug TEXT,
  category_name_ar TEXT,
  category_name_en TEXT,
  service_radius_km INT,
  delivery_fee_sar NUMERIC,
  min_order_sar NUMERIC,
  free_delivery_threshold_sar NUMERIC,
  rating NUMERIC,
  avg_delivery_minutes INT,
  distance_km DOUBLE PRECISION,
  logo_url TEXT,
  is_open BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    m.id,
    m.business_name,
    m.business_name_ar,
    m.city,
    c.slug AS category_slug,
    c.name_ar AS category_name_ar,
    c.name_en AS category_name_en,
    m.service_radius_km,
    m.delivery_fee_sar,
    m.min_order_sar,
    m.free_delivery_threshold_sar,
    m.rating,
    m.avg_delivery_minutes,
    ST_Distance(m.location, public.make_geography_point(user_lat, user_lng)) / 1000.0 AS distance_km,
    m.logo_url,
    public.is_merchant_open(m.id) AS is_open
  FROM public.merchants m
  LEFT JOIN public.categories c ON c.id = m.category_id
  WHERE m.status = 'active'
    AND m.is_subscription_active = true
    AND ST_DWithin(
      m.location,
      public.make_geography_point(user_lat, user_lng),
      m.service_radius_km * 1000
    )
  ORDER BY
    public.is_merchant_open(m.id) DESC,
    m.avg_delivery_minutes ASC,
    distance_km ASC,
    m.rating DESC,
    m.delivery_fee_sar ASC
  LIMIT max_results;
$$;

-- Address insert with geography
CREATE OR REPLACE FUNCTION public.insert_customer_address(
  p_label TEXT,
  p_address_line TEXT,
  p_city TEXT,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_is_default BOOLEAN DEFAULT false
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id UUID;
  v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_is_default THEN
    UPDATE public.customer_addresses SET is_default = false WHERE user_id = v_user_id;
  END IF;

  INSERT INTO public.customer_addresses (user_id, label, address_line, city, location, is_default)
  VALUES (
    v_user_id,
    p_label,
    p_address_line,
    p_city,
    public.make_geography_point(p_lat, p_lng),
    COALESCE(p_is_default, false)
  )
  RETURNING id INTO v_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.customer_addresses WHERE user_id = v_user_id AND is_default = true
  ) THEN
    UPDATE public.customer_addresses SET is_default = true WHERE id = v_id;
  END IF;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_default_address(p_address_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  UPDATE public.customer_addresses SET is_default = false WHERE user_id = v_user_id;
  UPDATE public.customer_addresses SET is_default = true
  WHERE id = p_address_id AND user_id = v_user_id;
END;
$$;

-- RLS updates
DROP POLICY IF EXISTS merchant_products_public_read ON public.merchant_products;
CREATE POLICY merchant_products_public_read ON public.merchant_products FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.status = 'active'
    )
  );

DROP POLICY IF EXISTS merchants_public_read ON public.merchants;
CREATE POLICY merchants_public_read ON public.merchants FOR SELECT
  USING (status = 'active' OR owner_user_id = auth.uid());

DROP POLICY IF EXISTS merchant_hours_public_read ON public.merchant_hours;
CREATE POLICY merchant_hours_public_read ON public.merchant_hours FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND (m.status = 'active' OR m.owner_user_id = auth.uid())
    )
  );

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

CREATE OR REPLACE FUNCTION public.get_my_addresses()
RETURNS TABLE (
  id UUID,
  label TEXT,
  address_line TEXT,
  city TEXT,
  is_default BOOLEAN,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    ca.id,
    ca.label,
    ca.address_line,
    ca.city,
    ca.is_default,
    ST_Y(ca.location::geometry) AS lat,
    ST_X(ca.location::geometry) AS lng
  FROM public.customer_addresses ca
  WHERE ca.user_id = auth.uid()
  ORDER BY ca.is_default DESC, ca.created_at DESC;
$$;
