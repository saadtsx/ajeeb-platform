-- Scope uploaded catalog rows to the merchant that uploaded them.
-- owner_merchant_id IS NULL  -> platform/admin catalog, offered to every merchant
-- owner_merchant_id IS SET   -> only offered to that merchant in the picker
--
-- Read policy stays open: customer storefront queries join product_master from
-- merchant_products, so narrowing SELECT here would blank out catalog names and
-- categories for shoppers. Ownership is applied by the merchant picker query.

ALTER TABLE public.product_master
  ADD COLUMN IF NOT EXISTS owner_merchant_id UUID
  REFERENCES public.merchants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS product_master_owner_merchant_id_idx
  ON public.product_master(owner_merchant_id);

-- SKUs are unique per owner, so two merchants can upload the same source
-- spreadsheet without overwriting each other's catalog rows.
ALTER TABLE public.product_master
  DROP CONSTRAINT IF EXISTS product_master_sku_key;

CREATE UNIQUE INDEX IF NOT EXISTS product_master_sku_platform_key
  ON public.product_master(sku)
  WHERE owner_merchant_id IS NULL AND sku IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS product_master_sku_owner_key
  ON public.product_master(sku, owner_merchant_id)
  WHERE owner_merchant_id IS NOT NULL AND sku IS NOT NULL;

-- Existing merchant uploads predate ownership. Attribute each one to the
-- merchant that already lists it, when that is unambiguous. Seeded platform
-- rows use fixed c0000000-... ids and stay shared.
UPDATE public.product_master pm
SET owner_merchant_id = sole.merchant_id
FROM (
  SELECT product_master_id, MIN(merchant_id::text)::uuid AS merchant_id
  FROM public.merchant_products
  WHERE product_master_id IS NOT NULL
  GROUP BY product_master_id
  HAVING COUNT(DISTINCT merchant_id) = 1
) AS sole
WHERE pm.id = sole.product_master_id
  AND pm.owner_merchant_id IS NULL
  AND pm.id::text NOT LIKE 'c0000000-0000-4000-8000-%';

COMMENT ON COLUMN public.product_master.owner_merchant_id IS
  'NULL = shared platform catalog; set = private to that merchant''s uploads.';
