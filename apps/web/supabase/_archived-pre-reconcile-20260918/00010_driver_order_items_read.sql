-- Allow assigned drivers to read the line items of orders they deliver.
-- Previously order_items only had customer/merchant/admin SELECT policies,
-- so the driver order-detail page showed an empty items list.

DROP POLICY IF EXISTS order_items_driver_select ON public.order_items;
CREATE POLICY order_items_driver_select ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.deliveries del
      JOIN public.drivers d ON d.id = del.driver_id
      WHERE del.order_id = order_items.order_id
        AND d.user_id = auth.uid()
    )
  );
