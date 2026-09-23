-- 00051 required auth.role() = service_role so client JWTs cannot pick
-- p_user_id. Umar's live AFTER INSERT trigger
-- notify_merchant_on_order_placed() PERFORM insert_notification while the
-- session JWT is still the placing customer. The trigger swallows errors,
-- so checkout succeeds and the merchant is never notified.
-- Allow nested trigger execution. Keep client EXECUTE revoked.

CREATE OR REPLACE FUNCTION public.insert_notification(
  p_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role'
     AND pg_trigger_depth() = 0 THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  INSERT INTO public.notifications (user_id, channel, title, body, data)
  VALUES (p_user_id, 'in_app', p_title, p_body, p_data)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.insert_notification(uuid, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.insert_notification(uuid, text, text, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.insert_notification(uuid, text, text, jsonb) FROM authenticated;

GRANT EXECUTE ON FUNCTION public.insert_notification(uuid, text, text, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
