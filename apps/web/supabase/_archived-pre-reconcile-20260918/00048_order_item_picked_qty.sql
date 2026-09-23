-- Picking progress for merchant order console.
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS picked_qty INT NOT NULL DEFAULT 0;

UPDATE public.order_items
SET picked_qty = 0
WHERE picked_qty IS NULL OR picked_qty < 0;
