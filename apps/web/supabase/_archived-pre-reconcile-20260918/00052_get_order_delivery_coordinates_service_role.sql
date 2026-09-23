-- get_order_delivery_coordinates is an internal helper for assigned-driver
-- navigation (getDriverDeliveryDetail / MapsLink). It returns fulfillment GPS
-- snapshotted at checkout. No customer, merchant, unassigned driver, or anon
-- client may look up an arbitrary order UUID. The server query already proves
-- driver assignment via RLS before calling this RPC with service_role.

CREATE OR REPLACE FUNCTION public.get_order_delivery_coordinates(p_order_id UUID)
RETURNS TABLE (lat DOUBLE PRECISION, lng DOUBLE PRECISION)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(
      ST_Y(o.delivery_location::geometry),
      ST_Y(ca.location::geometry)
    ) AS lat,
    COALESCE(
      ST_X(o.delivery_location::geometry),
      ST_X(ca.location::geometry)
    ) AS lng
  FROM public.orders o
  LEFT JOIN public.customer_addresses ca ON ca.id = o.delivery_address_id
  WHERE o.id = p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_order_delivery_coordinates(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_order_delivery_coordinates(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.get_order_delivery_coordinates(uuid) FROM authenticated;

GRANT EXECUTE ON FUNCTION public.get_order_delivery_coordinates(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
