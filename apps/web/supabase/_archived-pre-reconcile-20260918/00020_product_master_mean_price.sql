-- Store the mean merchant price on product_master so new merchants can
-- download a suggested Product Price when onboarding from the master list.

ALTER TABLE public.product_master
  ADD COLUMN IF NOT EXISTS mean_price_sar NUMERIC(10, 2)
  CHECK (mean_price_sar IS NULL OR mean_price_sar >= 0);

COMMENT ON COLUMN public.product_master.mean_price_sar IS
  'Average price_sar across all merchant_products linked to this master row. Used as the suggested price when exporting the onboarding master list.';

CREATE OR REPLACE FUNCTION public.refresh_product_master_mean_price(p_master_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_master_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.product_master pm
  SET mean_price_sar = sub.mean_price
  FROM (
    SELECT
      ROUND(AVG(mp.price_sar)::numeric, 2) AS mean_price
    FROM public.merchant_products mp
    WHERE mp.product_master_id = p_master_id
  ) AS sub
  WHERE pm.id = p_master_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_merchant_products_mean_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_product_master_mean_price(OLD.product_master_id);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.product_master_id IS DISTINCT FROM NEW.product_master_id THEN
      PERFORM public.refresh_product_master_mean_price(OLD.product_master_id);
    END IF;
    IF (
      OLD.product_master_id IS DISTINCT FROM NEW.product_master_id
      OR OLD.price_sar IS DISTINCT FROM NEW.price_sar
    ) THEN
      PERFORM public.refresh_product_master_mean_price(NEW.product_master_id);
    END IF;
    RETURN NEW;
  END IF;

  -- INSERT
  PERFORM public.refresh_product_master_mean_price(NEW.product_master_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS merchant_products_mean_price ON public.merchant_products;
CREATE TRIGGER merchant_products_mean_price
  AFTER INSERT OR UPDATE OF price_sar, product_master_id OR DELETE
  ON public.merchant_products
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_merchant_products_mean_price();

-- Backfill existing catalog from current merchant listings.
UPDATE public.product_master pm
SET mean_price_sar = sub.mean_price
FROM (
  SELECT
    mp.product_master_id,
    ROUND(AVG(mp.price_sar)::numeric, 2) AS mean_price
  FROM public.merchant_products mp
  WHERE mp.product_master_id IS NOT NULL
  GROUP BY mp.product_master_id
) AS sub
WHERE pm.id = sub.product_master_id;
