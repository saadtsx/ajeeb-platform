-- insert_notification is an internal helper for trusted server actions
-- (merchant/driver/admin order and delivery flows). Recipients are derived
-- from order.customer_id, merchants.owner_user_id, or drivers.user_id after
-- those actions authorize the business relationship. No client JWT may
-- choose p_user_id. Direct table INSERT remains RLS-denied (no INSERT policy).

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
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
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
