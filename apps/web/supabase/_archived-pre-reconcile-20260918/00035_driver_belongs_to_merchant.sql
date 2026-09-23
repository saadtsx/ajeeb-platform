-- One merchant owns many drivers, same shape as merchant_products.merchant_id.
-- merchant_drivers stays as the assignment link used by RLS, with at most one
-- merchant per driver.

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS merchant_id UUID REFERENCES public.merchants(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS drivers_merchant_id_idx ON public.drivers(merchant_id);

COMMENT ON COLUMN public.drivers.merchant_id IS
  'Owning store. One merchant has many drivers. Null only for unassigned or platform pool drivers.';

-- If a driver was linked to more than one store, keep the earliest link.
UPDATE public.drivers d
SET merchant_id = owned.merchant_id
FROM (
  SELECT DISTINCT ON (driver_id)
    driver_id,
    merchant_id
  FROM public.merchant_drivers
  ORDER BY driver_id, created_at ASC, id ASC
) AS owned
WHERE d.id = owned.driver_id
  AND d.merchant_id IS NULL;

DELETE FROM public.merchant_drivers md
USING public.drivers d
WHERE md.driver_id = d.id
  AND d.merchant_id IS NOT NULL
  AND md.merchant_id <> d.merchant_id;

INSERT INTO public.merchant_drivers (merchant_id, driver_id)
SELECT d.merchant_id, d.id
FROM public.drivers d
WHERE d.merchant_id IS NOT NULL
ON CONFLICT (merchant_id, driver_id) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS merchant_drivers_driver_id_unique
  ON public.merchant_drivers(driver_id);

CREATE OR REPLACE FUNCTION public.sync_driver_merchant_link()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'drivers' THEN
    IF NEW.merchant_id IS NULL THEN
      DELETE FROM public.merchant_drivers WHERE driver_id = NEW.id;
    ELSE
      DELETE FROM public.merchant_drivers
      WHERE driver_id = NEW.id
        AND merchant_id <> NEW.merchant_id;
      INSERT INTO public.merchant_drivers (merchant_id, driver_id)
      VALUES (NEW.merchant_id, NEW.id)
      ON CONFLICT (merchant_id, driver_id) DO NOTHING;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    UPDATE public.drivers
    SET merchant_id = NULL
    WHERE id = OLD.driver_id
      AND merchant_id IS NOT DISTINCT FROM OLD.merchant_id;
    RETURN OLD;
  END IF;

  UPDATE public.drivers
  SET merchant_id = NEW.merchant_id
  WHERE id = NEW.driver_id
    AND merchant_id IS DISTINCT FROM NEW.merchant_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS drivers_sync_merchant_link ON public.drivers;
CREATE TRIGGER drivers_sync_merchant_link
  AFTER INSERT OR UPDATE OF merchant_id ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_driver_merchant_link();

DROP TRIGGER IF EXISTS merchant_drivers_sync_driver_owner ON public.merchant_drivers;
CREATE TRIGGER merchant_drivers_sync_driver_owner
  AFTER INSERT OR UPDATE OF merchant_id, driver_id OR DELETE ON public.merchant_drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_driver_merchant_link();
