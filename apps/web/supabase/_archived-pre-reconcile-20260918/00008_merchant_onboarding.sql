-- Merchant self-serve onboarding: create store RPC + owner update guard

-- Prevent merchants from self-approving or changing ownership
CREATE OR REPLACE FUNCTION public.guard_merchant_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = auth.uid() AND u.role = 'admin'
  ) THEN
    RETURN NEW;
  END IF;

  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'cannot_change_owner';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status := OLD.status;
  END IF;

  IF NEW.is_subscription_active IS DISTINCT FROM OLD.is_subscription_active THEN
    NEW.is_subscription_active := OLD.is_subscription_active;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS merchants_owner_update_guard ON public.merchants;
CREATE TRIGGER merchants_owner_update_guard
  BEFORE UPDATE ON public.merchants
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_merchant_owner_update();

-- Create pending store + promote customer to merchant (one store per owner)
CREATE OR REPLACE FUNCTION public.create_merchant_store(
  p_business_name TEXT,
  p_business_name_ar TEXT,
  p_phone TEXT,
  p_city TEXT,
  p_address_line TEXT,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_service_radius_km INT DEFAULT 10,
  p_delivery_fee_sar NUMERIC DEFAULT 0,
  p_min_order_sar NUMERIC DEFAULT 0,
  p_free_delivery_threshold_sar NUMERIC DEFAULT 0,
  p_category_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_role public.user_role;
  v_merchant_id UUID;
  v_email TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT role, email INTO v_role, v_email
  FROM public.users
  WHERE id = v_user_id;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'user_not_found';
  END IF;

  IF v_role NOT IN ('customer', 'merchant') THEN
    RAISE EXCEPTION 'invalid_role';
  END IF;

  IF EXISTS (SELECT 1 FROM public.merchants WHERE owner_user_id = v_user_id) THEN
    RAISE EXCEPTION 'merchant_already_exists';
  END IF;

  IF p_business_name IS NULL OR length(trim(p_business_name)) < 2 THEN
    RAISE EXCEPTION 'invalid_business_name';
  END IF;

  IF p_phone IS NULL OR length(trim(p_phone)) < 8 THEN
    RAISE EXCEPTION 'invalid_phone';
  END IF;

  IF p_city IS NULL OR length(trim(p_city)) < 2 THEN
    RAISE EXCEPTION 'invalid_city';
  END IF;

  IF p_lat IS NULL OR p_lng IS NULL OR p_lat < -90 OR p_lat > 90 OR p_lng < -180 OR p_lng > 180 THEN
    RAISE EXCEPTION 'invalid_location';
  END IF;

  IF p_service_radius_km NOT IN (5, 10, 15, 20) THEN
    RAISE EXCEPTION 'invalid_radius';
  END IF;

  IF p_delivery_fee_sar < 0 OR p_min_order_sar < 0 OR p_free_delivery_threshold_sar < 0 THEN
    RAISE EXCEPTION 'invalid_delivery_settings';
  END IF;

  INSERT INTO public.merchants (
    owner_user_id,
    business_name,
    business_name_ar,
    phone,
    email,
    city,
    address_line,
    location,
    service_radius_km,
    delivery_fee_sar,
    min_order_sar,
    free_delivery_threshold_sar,
    category_id,
    status,
    is_subscription_active
  ) VALUES (
    v_user_id,
    trim(p_business_name),
    NULLIF(trim(p_business_name_ar), ''),
    trim(p_phone),
    v_email,
    trim(p_city),
    NULLIF(trim(p_address_line), ''),
    public.make_geography_point(p_lat, p_lng),
    p_service_radius_km,
    p_delivery_fee_sar,
    p_min_order_sar,
    p_free_delivery_threshold_sar,
    p_category_id,
    'pending',
    false
  )
  RETURNING id INTO v_merchant_id;

  INSERT INTO public.merchant_hours (merchant_id, day_of_week, opens_at, closes_at, is_closed)
  SELECT v_merchant_id, d, '08:00'::time, '23:00'::time, false
  FROM generate_series(0, 6) AS d
  ON CONFLICT (merchant_id, day_of_week) DO NOTHING;

  IF v_role = 'customer' THEN
    UPDATE public.users SET role = 'merchant' WHERE id = v_user_id;
  END IF;

  RETURN v_merchant_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_merchant_store(
  TEXT, TEXT, TEXT, TEXT, TEXT,
  DOUBLE PRECISION, DOUBLE PRECISION,
  INT, NUMERIC, NUMERIC, NUMERIC, UUID
) TO authenticated;
