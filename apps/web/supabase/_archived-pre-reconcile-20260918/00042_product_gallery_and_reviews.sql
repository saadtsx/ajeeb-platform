-- Gallery images for product_master + original customer reviews.
-- Does not insert catalog products; only attaches extra image rows and review storage.

CREATE TABLE IF NOT EXISTS public.product_master_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_master_id UUID NOT NULL REFERENCES public.product_master(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT product_master_images_url_unique UNIQUE (product_master_id, image_url)
);

CREATE INDEX IF NOT EXISTS product_master_images_product_idx
  ON public.product_master_images (product_master_id, sort_order);

INSERT INTO public.product_master_images (product_master_id, image_url, sort_order)
SELECT id, image_url, 0
FROM public.product_master
WHERE image_url IS NOT NULL AND length(trim(image_url)) > 0
ON CONFLICT (product_master_id, image_url) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_master_id UUID NOT NULL REFERENCES public.product_master(id) ON DELETE CASCADE,
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL DEFAULT 'Customer',
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL CHECK (length(trim(comment)) BETWEEN 3 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT product_reviews_one_per_customer UNIQUE (customer_id, product_master_id, merchant_id)
);

CREATE INDEX IF NOT EXISTS product_reviews_product_idx
  ON public.product_reviews (product_master_id, merchant_id, created_at DESC);

ALTER TABLE public.product_master_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS product_master_images_public_read ON public.product_master_images;
CREATE POLICY product_master_images_public_read ON public.product_master_images
  FOR SELECT USING (true);

DROP POLICY IF EXISTS product_master_images_staff_write ON public.product_master_images;
CREATE POLICY product_master_images_staff_write ON public.product_master_images
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('merchant', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('merchant', 'admin')
    )
  );

DROP POLICY IF EXISTS product_reviews_public_read ON public.product_reviews;
CREATE POLICY product_reviews_public_read ON public.product_reviews
  FOR SELECT USING (true);

DROP POLICY IF EXISTS product_reviews_customer_insert ON public.product_reviews;
CREATE POLICY product_reviews_customer_insert ON public.product_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = customer_id
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'customer'
    )
  );

DROP POLICY IF EXISTS product_reviews_customer_update ON public.product_reviews;
CREATE POLICY product_reviews_customer_update ON public.product_reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = customer_id)
  WITH CHECK (auth.uid() = customer_id);

GRANT SELECT ON public.product_master_images TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_master_images TO authenticated;
GRANT SELECT ON public.product_reviews TO anon, authenticated;
GRANT INSERT, UPDATE ON public.product_reviews TO authenticated;
