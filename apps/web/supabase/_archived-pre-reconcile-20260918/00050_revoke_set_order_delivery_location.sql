-- orders.delivery_location is snapshotted by place_customer_order from a
-- customer-owned saved address after is_within_merchant_radius. No app
-- caller, order UX, or product contract allows changing it afterwards.
-- The leftover SECURITY DEFINER helper from 00004 accepted raw lat/lng
-- from any authenticated customer and rewrote fulfillment GPS, which
-- get_order_delivery_coordinates serves to driver map links.

CREATE OR REPLACE FUNCTION public.set_order_delivery_location(
  p_order_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RAISE EXCEPTION 'not_authorized';
END;
$$;

REVOKE ALL ON FUNCTION public.set_order_delivery_location(uuid, double precision, double precision) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_order_delivery_location(uuid, double precision, double precision) FROM anon;
REVOKE ALL ON FUNCTION public.set_order_delivery_location(uuid, double precision, double precision) FROM authenticated;

GRANT EXECUTE ON FUNCTION public.set_order_delivery_location(uuid, double precision, double precision) TO service_role;

NOTIFY pgrst, 'reload schema';
