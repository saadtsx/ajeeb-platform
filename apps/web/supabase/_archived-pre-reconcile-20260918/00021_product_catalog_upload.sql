-- Shared product catalog upload: storage + merchant/admin write paths

ALTER TABLE public.product_master
  ADD COLUMN IF NOT EXISTS list_price_sar NUMERIC(10, 2) NOT NULL DEFAULT 0
  CHECK (list_price_sar >= 0);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO NOTHING;

-- Merchants and admins can upload catalog images
DROP POLICY IF EXISTS product_images_storage_merchant_insert ON storage.objects;
CREATE POLICY product_images_storage_merchant_insert ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (
      EXISTS (
        SELECT 1 FROM public.merchants m
        WHERE m.owner_user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid() AND u.role = 'admin'
      )
    )
  );

DROP POLICY IF EXISTS product_images_storage_public_select ON storage.objects;
CREATE POLICY product_images_storage_public_select ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'product-images');

-- Platform catalog writes: merchants seed/update master catalog during onboarding uploads
DROP POLICY IF EXISTS product_master_merchant_write ON public.product_master;
CREATE POLICY product_master_merchant_write ON public.product_master FOR ALL
  TO authenticated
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

DROP POLICY IF EXISTS categories_merchant_write ON public.categories;
CREATE POLICY categories_merchant_write ON public.categories FOR ALL
  TO authenticated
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
