-- Driver registration: ID proof document URL + storage for driver docs

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS id_proof_url TEXT;

-- Storage bucket for driver license + ID proof images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'driver-documents',
  'driver-documents',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Merchants (store owners) can upload docs while registering drivers
DROP POLICY IF EXISTS driver_documents_storage_merchant_insert ON storage.objects;
CREATE POLICY driver_documents_storage_merchant_insert ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'driver-documents'
    AND EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.owner_user_id = auth.uid()
    )
  );

-- Merchants can read docs for drivers linked to their store
DROP POLICY IF EXISTS driver_documents_storage_merchant_select ON storage.objects;
CREATE POLICY driver_documents_storage_merchant_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'driver-documents'
    AND EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      JOIN public.merchants m ON m.id = md.merchant_id
      JOIN public.drivers d ON d.id = md.driver_id
      WHERE m.owner_user_id = auth.uid()
        AND (
          d.license_url = name
          OR d.id_proof_url = name
          OR name LIKE (d.id::text || '/%')
        )
    )
  );

-- Drivers can read their own documents
DROP POLICY IF EXISTS driver_documents_storage_driver_select ON storage.objects;
CREATE POLICY driver_documents_storage_driver_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'driver-documents'
    AND EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.user_id = auth.uid()
        AND (
          d.license_url = name
          OR d.id_proof_url = name
          OR name LIKE (d.id::text || '/%')
        )
    )
  );

-- Admins can read all driver documents
DROP POLICY IF EXISTS driver_documents_storage_admin_select ON storage.objects;
CREATE POLICY driver_documents_storage_admin_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'driver-documents'
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );
