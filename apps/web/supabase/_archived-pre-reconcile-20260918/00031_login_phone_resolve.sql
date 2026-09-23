-- Phone login: sync profile phone from auth metadata and resolve login by mobile.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, phone, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.phone), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'phone'), '')
    ),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$;

UPDATE public.users u
SET phone = NULLIF(trim(au.raw_user_meta_data->>'phone'), '')
FROM auth.users au
WHERE u.id = au.id
  AND (u.phone IS NULL OR trim(u.phone) = '')
  AND au.raw_user_meta_data->>'phone' IS NOT NULL
  AND length(trim(au.raw_user_meta_data->>'phone')) > 0;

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

  SELECT u.email INTO v_email
  FROM public.users u
  WHERE u.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT u.email INTO v_email
  FROM public.users u
  WHERE u.email = v_digits || '@phone.ajeeb.app'
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT COALESCE(NULLIF(trim(m.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.merchants m
  JOIN public.users u ON u.id = m.owner_user_id
  WHERE m.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT u.email INTO v_email
  FROM public.drivers d
  JOIN public.users u ON u.id = d.user_id
  WHERE d.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT au.email INTO v_email
  FROM auth.users au
  WHERE au.raw_user_meta_data->>'phone' = ANY (v_variants)
     OR au.email = v_digits || '@phone.ajeeb.app'
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_login_email_by_phone(TEXT) TO service_role;
