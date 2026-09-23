-- Backfill orders stuck at on_the_way while delivery is at the customer.
-- Runs in a separate migration after 00016 commits the new enum value.

UPDATE public.orders o
SET status = 'arrived_at_customer'
FROM public.deliveries d
WHERE d.order_id = o.id
  AND d.status = 'arrived_at_customer'
  AND o.status = 'on_the_way';
