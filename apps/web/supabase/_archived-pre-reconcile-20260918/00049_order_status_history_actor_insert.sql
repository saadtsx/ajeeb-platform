-- Order lifecycle history is an operational audit log, not a customer write
-- surface. Customer JWT INSERT was enough to forge ready_for_pickup and
-- satisfy the driver pickup gate while orders.status stayed pending.
--
-- Legitimate customer history rows still come from:
--   place_customer_order (SECURITY DEFINER, bypasses RLS)
--   customer/merchant cancel actions (service-role admin client)
-- Merchant kitchen + assigned-driver delivery updates keep JWT INSERT.

DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;

CREATE POLICY order_status_history_insert ON public.order_status_history
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = order_id
      AND (
        EXISTS (
          SELECT 1
          FROM public.merchants m
          WHERE m.id = o.merchant_id
            AND m.owner_user_id = auth.uid()
        )
        OR EXISTS (
          SELECT 1
          FROM public.deliveries del
          JOIN public.drivers d ON d.id = del.driver_id
          WHERE del.order_id = o.id
            AND d.user_id = auth.uid()
        )
      )
  )
);
