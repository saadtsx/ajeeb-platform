-- Order money, stock, radius, min-order, and line items are created only by
-- place_customer_order (SECURITY DEFINER). Direct customer INSERT was leftover
-- from 00002/00003 and allowed forged totals without the checkout RPC.

DROP POLICY IF EXISTS orders_customer_insert ON public.orders;
DROP POLICY IF EXISTS order_items_customer_insert ON public.order_items;
