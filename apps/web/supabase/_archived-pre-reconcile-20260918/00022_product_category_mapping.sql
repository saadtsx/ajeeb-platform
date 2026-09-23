-- Enforce categories (one) -> product_master (many).
-- Category rows themselves are inserted/updated by the spreadsheet importer
-- before each product_master row is written.

ALTER TABLE public.product_master
  ADD COLUMN IF NOT EXISTS category_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'product_master_category_id_fkey'
      AND conrelid = 'public.product_master'::regclass
  ) THEN
    ALTER TABLE public.product_master
      ADD CONSTRAINT product_master_category_id_fkey
      FOREIGN KEY (category_id)
      REFERENCES public.categories(id)
      ON DELETE SET NULL;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS product_master_category_id_idx
  ON public.product_master(category_id);

COMMENT ON COLUMN public.product_master.category_id IS
  'Many products can reference one categories row.';
