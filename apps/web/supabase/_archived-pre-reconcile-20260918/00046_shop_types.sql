-- Shop types (what kind of store merchants run) — separate from product catalog categories.

CREATE TABLE IF NOT EXISTS public.shop_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER shop_types_updated_at
  BEFORE UPDATE ON public.shop_types
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.merchant_shop_types (
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  shop_type_id UUID NOT NULL REFERENCES public.shop_types(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, shop_type_id)
);

CREATE INDEX IF NOT EXISTS merchant_shop_types_shop_type_id_idx
  ON public.merchant_shop_types(shop_type_id);

ALTER TABLE public.shop_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_shop_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_types_public_read ON public.shop_types;
CREATE POLICY shop_types_public_read ON public.shop_types FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS shop_types_admin_all ON public.shop_types;
CREATE POLICY shop_types_admin_all ON public.shop_types FOR ALL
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

DROP POLICY IF EXISTS merchant_shop_types_public_read ON public.merchant_shop_types;
CREATE POLICY merchant_shop_types_public_read ON public.merchant_shop_types FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id
        AND m.status = 'active'
        AND m.is_subscription_active = true
    )
  );

DROP POLICY IF EXISTS merchant_shop_types_owner_read ON public.merchant_shop_types;
CREATE POLICY merchant_shop_types_owner_read ON public.merchant_shop_types FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS merchant_shop_types_admin_all ON public.merchant_shop_types;
CREATE POLICY merchant_shop_types_admin_all ON public.merchant_shop_types FOR ALL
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

INSERT INTO public.shop_types (slug, name_en, name_ar, sort_order) VALUES
  ('supermarkets', 'Supermarkets', 'سوبرماركت', 1),
  ('pharmacies', 'Pharmacies', 'صيدليات', 2),
  ('bakeries-cakes', 'Bakeries & Cakes', 'مخابز وحلويات', 3),
  ('back-to-school', 'Back to School', 'العودة للمدرسة', 4),
  ('pet-shops', 'Pet Shops', 'محلات الحيوانات', 5),
  ('home-living', 'Home & Living', 'المنزل والمعيشة', 6),
  ('butchery-seafood', 'Butchery & Seafood', 'ملحمة ومأكولات بحرية', 7),
  ('toys-baby-care', 'Toys & Baby Care', 'ألعاب ومستلزمات أطفال', 8),
  ('specialty', 'Specialty', 'متاجر متخصصة', 9),
  ('stationery-party', 'Stationery & Party Supplies', 'قرطاسية ومستلزمات حفلات', 10),
  ('flower-shops', 'Flower Shops', 'محلات الزهور', 11),
  ('electronics', 'Electronics', 'إلكترونيات', 12),
  ('restaurants', 'Restaurants', 'مطاعم', 13),
  ('giving-back', 'Giving Back', 'عطاء خيري', 14),
  ('fruits-vegetables', 'Fruits & Vegetables', 'فواكه وخضار', 15),
  ('cosmetics-beauty', 'Cosmetics & Beauty', 'تجميل وعناية', 16),
  ('perfumes', 'Perfumes', 'عطور', 17),
  ('organic-shops', 'Organic Shops', 'منتجات عضوية', 18),
  ('water', 'Water', 'مياه', 19),
  ('fitness-nutrition', 'Fitness Nutrition', 'تغذية رياضية', 20)
ON CONFLICT (slug) DO NOTHING;

-- Backfill from legacy merchant_categories where slugs map cleanly.
INSERT INTO public.merchant_shop_types (merchant_id, shop_type_id)
SELECT mc.merchant_id, st.id
FROM public.merchant_categories mc
JOIN public.categories c ON c.id = mc.category_id
JOIN public.shop_types st ON st.slug = CASE c.slug
  WHEN 'grocery' THEN 'supermarkets'
  WHEN 'pharmacy' THEN 'pharmacies'
  WHEN 'bakery' THEN 'bakeries-cakes'
  WHEN 'meat' THEN 'butchery-seafood'
  WHEN 'nuts-seeds' THEN 'specialty'
  ELSE NULL
END
WHERE st.slug IS NOT NULL
ON CONFLICT (merchant_id, shop_type_id) DO NOTHING;

INSERT INTO public.merchant_shop_types (merchant_id, shop_type_id)
SELECT m.id, st.id
FROM public.merchants m
JOIN public.categories c ON c.id = m.category_id
JOIN public.shop_types st ON st.slug = CASE c.slug
  WHEN 'grocery' THEN 'supermarkets'
  WHEN 'pharmacy' THEN 'pharmacies'
  WHEN 'bakery' THEN 'bakeries-cakes'
  WHEN 'meat' THEN 'butchery-seafood'
  WHEN 'nuts-seeds' THEN 'specialty'
  ELSE NULL
END
WHERE st.slug IS NOT NULL
ON CONFLICT (merchant_id, shop_type_id) DO NOTHING;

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
  shop_type_slugs TEXT[],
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
    COALESCE(
      (
        SELECT array_agg(DISTINCT st.slug ORDER BY st.slug)
        FROM public.merchant_shop_types mst
        JOIN public.shop_types st ON st.id = mst.shop_type_id
        WHERE mst.merchant_id = m.id AND st.is_active = true
      ),
      ARRAY[]::TEXT[]
    ) AS shop_type_slugs,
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
