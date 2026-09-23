-- Merchants can belong to multiple catalog categories.

CREATE TABLE IF NOT EXISTS public.merchant_categories (
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, category_id)
);

CREATE INDEX IF NOT EXISTS merchant_categories_category_id_idx
  ON public.merchant_categories(category_id);

INSERT INTO public.merchant_categories (merchant_id, category_id)
SELECT m.id, m.category_id
FROM public.merchants m
WHERE m.category_id IS NOT NULL
ON CONFLICT (merchant_id, category_id) DO NOTHING;

ALTER TABLE public.merchant_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS merchant_categories_public_read ON public.merchant_categories;
CREATE POLICY merchant_categories_public_read ON public.merchant_categories FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id
        AND m.status = 'active'
        AND m.is_subscription_active = true
    )
  );

DROP POLICY IF EXISTS merchant_categories_owner_read ON public.merchant_categories;
CREATE POLICY merchant_categories_owner_read ON public.merchant_categories FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS merchant_categories_admin_all ON public.merchant_categories;
CREATE POLICY merchant_categories_admin_all ON public.merchant_categories FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

DROP FUNCTION IF EXISTS public.get_nearby_merchants(double precision, double precision, integer);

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
  category_slugs TEXT[],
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
    COALESCE(
      (
        SELECT array_agg(DISTINCT cat.slug ORDER BY cat.slug)
        FROM public.merchant_categories mc
        JOIN public.categories cat ON cat.id = mc.category_id
        WHERE mc.merchant_id = m.id
      ),
      CASE WHEN c.slug IS NOT NULL THEN ARRAY[c.slug] ELSE ARRAY[]::TEXT[] END
    ) AS category_slugs,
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

GRANT EXECUTE ON FUNCTION public.get_nearby_merchants(double precision, double precision, integer)
  TO anon, authenticated;
