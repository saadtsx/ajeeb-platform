-- Public browse RPCs for guest marketplace (read-only geo helpers).
GRANT EXECUTE ON FUNCTION public.get_nearby_merchants(double precision, double precision, integer) TO anon;
GRANT EXECUTE ON FUNCTION public.is_merchant_open(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_within_merchant_radius(uuid, double precision, double precision) TO anon;
