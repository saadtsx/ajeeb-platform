-- Each product_master row may have at most 3 gallery images.

CREATE OR REPLACE FUNCTION public.enforce_product_master_images_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_count INT;
BEGIN
  SELECT COUNT(*) INTO current_count
  FROM public.product_master_images
  WHERE product_master_id = NEW.product_master_id;

  IF current_count >= 3 THEN
    RAISE EXCEPTION 'A product can have at most 3 images';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS product_master_images_max_three ON public.product_master_images;
CREATE TRIGGER product_master_images_max_three
  BEFORE INSERT ON public.product_master_images
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_product_master_images_limit();
