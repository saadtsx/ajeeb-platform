-- Merchant onboarding: address proof + municipal (Balady) license

ALTER TABLE public.merchants
  ADD COLUMN IF NOT EXISTS address_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS municipal_license_url TEXT;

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
          OR m.address_proof_url = name
          OR m.municipal_license_url = name
          OR name LIKE (m.id::text || '/%')
        )
    )
  );
