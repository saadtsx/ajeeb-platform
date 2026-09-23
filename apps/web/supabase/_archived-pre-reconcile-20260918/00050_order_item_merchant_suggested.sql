-- Customer-approved merchant suggestions skip the merchant pick console.

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS merchant_suggested BOOLEAN NOT NULL DEFAULT false;

-- Backfill lines the customer added from merchant alternative options.
UPDATE public.order_items oi
SET
  merchant_suggested = true,
  picked_qty = oi.quantity
FROM public.order_change_requests ocr
WHERE ocr.order_id = oi.order_id
  AND ocr.status = 'accepted'
  AND ocr.customer_response = 'chose_alternatives'
  AND oi.merchant_suggested = false
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(COALESCE(ocr.proposed_items -> 'options', '[]'::jsonb)) opt
    WHERE (opt ->> 'product_id')::uuid = oi.merchant_product_id
  );
