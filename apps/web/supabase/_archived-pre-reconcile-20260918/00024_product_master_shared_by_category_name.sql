-- product_master: one shared row per category + product name.
-- merchant_products: each merchant's price, stock, and listings.
--
-- Before clearing owner_merchant_id, merge rows that would violate
-- product_master_sku_platform_key (same sku, multiple rows → one platform row).

DO $$
DECLARE
  sku_rec RECORD;
  name_rec RECORD;
  keep_id UUID;
  lose_id UUID;
BEGIN
  -- 1) Merge duplicate SKUs (e.g. two merchants imported sku "23").
  FOR sku_rec IN
    SELECT sku
    FROM public.product_master
    WHERE sku IS NOT NULL
      AND id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    GROUP BY sku
    HAVING COUNT(*) > 1
  LOOP
    SELECT pm.id INTO keep_id
    FROM public.product_master pm
    WHERE pm.sku = sku_rec.sku
      AND pm.id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    ORDER BY (pm.owner_merchant_id IS NULL) DESC, pm.created_at ASC, pm.id
    LIMIT 1;

    FOR lose_id IN
      SELECT pm.id
      FROM public.product_master pm
      WHERE pm.sku = sku_rec.sku
        AND pm.id <> keep_id
        AND pm.id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    LOOP
      UPDATE public.merchant_products
      SET product_master_id = keep_id
      WHERE product_master_id = lose_id;

      DELETE FROM public.product_master WHERE id = lose_id;
    END LOOP;
  END LOOP;

  -- 2) Merge same category + English name (different SKUs, same product title).
  FOR name_rec IN
    SELECT category_id, lower(trim(name_en)) AS name_key
    FROM public.product_master
    WHERE category_id IS NOT NULL
      AND trim(name_en) <> ''
      AND id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    GROUP BY category_id, lower(trim(name_en))
    HAVING COUNT(*) > 1
  LOOP
    SELECT pm.id INTO keep_id
    FROM public.product_master pm
    WHERE pm.category_id = name_rec.category_id
      AND lower(trim(pm.name_en)) = name_rec.name_key
      AND pm.id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    ORDER BY (pm.owner_merchant_id IS NULL) DESC, pm.created_at ASC, pm.id
    LIMIT 1;

    FOR lose_id IN
      SELECT pm.id
      FROM public.product_master pm
      WHERE pm.category_id = name_rec.category_id
        AND lower(trim(pm.name_en)) = name_rec.name_key
        AND pm.id <> keep_id
        AND pm.id::text NOT LIKE 'c0000000-0000-4000-8000-%'
    LOOP
      UPDATE public.merchant_products
      SET product_master_id = keep_id
      WHERE product_master_id = lose_id;

      DELETE FROM public.product_master WHERE id = lose_id;
    END LOOP;
  END LOOP;
END
$$;

UPDATE public.product_master
SET owner_merchant_id = NULL
WHERE owner_merchant_id IS NOT NULL
  AND id::text NOT LIKE 'c0000000-0000-4000-8000-%';

COMMENT ON COLUMN public.product_master.owner_merchant_id IS
  'Legacy column; shared catalog imports leave this NULL. Uniqueness is category_id + product name in application logic.';
