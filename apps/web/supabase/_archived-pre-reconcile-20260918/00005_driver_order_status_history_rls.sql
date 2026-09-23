-- Allow assigned drivers to read/write order_status_history for their deliveries

DROP POLICY IF EXISTS order_status_history_select ON public.order_status_history;
CREATE POLICY order_status_history_select ON public.order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
          OR EXISTS (
            SELECT 1 FROM public.deliveries del
            JOIN public.drivers d ON d.id = del.driver_id
            WHERE del.order_id = o.id AND d.user_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;
CREATE POLICY order_status_history_insert ON public.order_status_history FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
          OR EXISTS (
            SELECT 1 FROM public.deliveries del
            JOIN public.drivers d ON d.id = del.driver_id
            WHERE del.order_id = o.id AND d.user_id = auth.uid()
          )
        )
    )
  );
