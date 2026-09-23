-- Phone login must use the auth user email, not merchants.email.
-- Also keep the owner profile phone in sync when a store is created.

CREATE OR REPLACE FUNCTION public.resolve_login_email_by_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_digits TEXT;
  v_local TEXT;
  v_variants TEXT[];
  v_synthetics TEXT[];
  v_email TEXT;
BEGIN
  IF p_phone IS NULL OR length(trim(p_phone)) = 0 THEN
    RETURN NULL;
  END IF;

  v_digits := regexp_replace(p_phone, '\D', '', 'g');
  IF length(v_digits) < 9 THEN
    RETURN NULL;
  END IF;

  IF v_digits LIKE '966%' AND length(v_digits) >= 12 THEN
    v_local := substring(v_digits from 4);
  ELSIF v_digits LIKE '05%' AND length(v_digits) >= 10 THEN
    v_local := substring(v_digits from 2);
  ELSIF v_digits LIKE '5%' AND length(v_digits) = 9 THEN
    v_local := v_digits;
    v_digits := '966' || v_digits;
  ELSE
    v_local := v_digits;
  END IF;

  v_variants := ARRAY[
    trim(p_phone),
    '+' || v_digits,
    v_digits,
    v_local,
    '0' || v_local
  ];
  v_synthetics := ARRAY[
    v_digits || '@phone.ajeeb.app',
    v_local || '@phone.ajeeb.app',
    '0' || v_local || '@phone.ajeeb.app'
  ];

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.users u
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE u.phone = ANY (v_variants)
     OR u.email = ANY (v_synthetics)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.merchants m
  JOIN public.users u ON u.id = m.owner_user_id
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE m.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.drivers d
  JOIN public.users u ON u.id = d.user_id
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE d.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT au.email INTO v_email
  FROM auth.users au
  WHERE au.raw_user_meta_data->>'phone' = ANY (v_variants)
     OR au.email = ANY (v_synthetics)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  RETURN NULL;
END;
$$;

-- Postgres cannot change parameter defaults via CREATE OR REPLACE; drop first.
DROP FUNCTION IF EXISTS public.create_merchant_store(
  TEXT, TEXT, TEXT, TEXT, TEXT,
  DOUBLE PRECISION, DOUBLE PRECISION,
  INT, NUMERIC, NUMERIC, NUMERIC, UUID
);

DROP FUNCTION IF EXISTS public.create_merchant_store(
  TEXT, TEXT, TEXT, TEXT, TEXT,
  DOUBLE PRECISION, DOUBLE PRECISION,
  INT, NUMERIC, NUMERIC, NUMERIC, UUID, TEXT
);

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
  p_category_id UUID DEFAULT NULL,
  p_commercial_registration_number TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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
    commercial_registration_number,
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
    NULLIF(trim(p_commercial_registration_number), ''),
    'pending',
    false
  )
  RETURNING id INTO v_merchant_id;

  INSERT INTO public.merchant_hours (merchant_id, day_of_week, opens_at, closes_at, is_closed)
  SELECT v_merchant_id, d, '08:00'::time, '23:00'::time, false
  FROM generate_series(0, 6) AS d
  ON CONFLICT (merchant_id, day_of_week) DO NOTHING;

  UPDATE public.users
  SET phone = COALESCE(NULLIF(trim(phone), ''), trim(p_phone))
  WHERE id = v_user_id;

  IF v_role = 'customer' THEN
    PERFORM set_config('app.allow_role_change', 'true', true);
    UPDATE public.users SET role = 'merchant' WHERE id = v_user_id;
    PERFORM set_config('app.allow_role_change', '', true);
  END IF;

  RETURN v_merchant_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_merchant_store(
  TEXT, TEXT, TEXT, TEXT, TEXT,
  DOUBLE PRECISION, DOUBLE PRECISION,
  INT, NUMERIC, NUMERIC, NUMERIC, UUID, TEXT
) TO authenticated;
