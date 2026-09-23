-- Merchant KYC: owner ID + shop registration document types and storage

ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS owner_id_type TEXT,
  ADD COLUMN IF NOT EXISTS shop_registration_type TEXT;

-- Private bucket for merchant onboarding documents (jpeg/png/pdf, no size limit)
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES (
  'merchant-documents',
  'merchant-documents',
  false,
  ARRAY['image/jpeg', 'image/png', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Merchant owners can upload their own onboarding documents
DROP POLICY IF EXISTS merchant_documents_storage_owner_insert ON storage.objects;
CREATE POLICY merchant_documents_storage_owner_insert ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'merchant-documents'
    AND EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.owner_user_id = auth.uid()
        AND name LIKE (m.id::text || '/%')
    )
  );

-- Merchant owners can read their own documents
DROP POLICY IF EXISTS merchant_documents_storage_owner_select ON storage.objects;
CREATE POLICY merchant_documents_storage_owner_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'merchant-documents'
    AND EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.owner_user_id = auth.uid()
        AND (
          m.national_id_url = name
          OR m.shop_registration_url = name
          OR name LIKE (m.id::text || '/%')
        )
    )
  );

-- Admins can read all merchant documents
DROP POLICY IF EXISTS merchant_documents_storage_admin_select ON storage.objects;
CREATE POLICY merchant_documents_storage_admin_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'merchant-documents'
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );
