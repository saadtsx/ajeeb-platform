-- Atomic driver transfer: DELETE + INSERT within one transaction so Realtime
-- emits DELETE to the previous driver and INSERT to the new driver, without
-- leaving the order in a partial state on failure.

CREATE OR REPLACE FUNCTION public.transfer_delivery_atomic(
  p_order_id UUID,
  p_new_driver_id UUID,
  p_expected_delivery_id UUID,
  p_expected_current_driver_id UUID,
  p_history_note TEXT DEFAULT NULL
)
RETURNS TABLE (
  delivery_id UUID,
  order_id UUID,
  previous_driver_id UUID,
  new_driver_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID;
  v_role public.user_role;
  v_order RECORD;
  v_delivery RECORD;
  v_new_driver RECORD;
  v_now TIMESTAMPTZ := now();
  v_delivery_id UUID;
  v_created_at TIMESTAMPTZ;
  v_pickup_location geography;
  v_delivery_location geography;
  v_proof_count INT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT u.role INTO v_role FROM public.users u WHERE u.id = v_user_id;
  IF v_role IS NULL OR v_role NOT IN ('merchant', 'admin') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT o.id, o.merchant_id, o.driver_id AS order_driver_id
  INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_role = 'merchant' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = v_order.merchant_id AND m.owner_user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
  END IF;

  SELECT d.*
  INTO v_delivery
  FROM public.deliveries d
  WHERE d.order_id = p_order_id
  FOR UPDATE;

  IF v_delivery.id IS NULL THEN
    RAISE EXCEPTION 'delivery_not_found';
  END IF;

  IF v_delivery.id <> p_expected_delivery_id THEN
    RAISE EXCEPTION 'delivery_changed';
  END IF;

  IF v_delivery.driver_id IS DISTINCT FROM p_expected_current_driver_id THEN
    RAISE EXCEPTION 'driver_changed';
  END IF;

  IF v_order.order_driver_id IS DISTINCT FROM p_expected_current_driver_id THEN
    RAISE EXCEPTION 'driver_changed';
  END IF;

  IF p_new_driver_id = p_expected_current_driver_id THEN
    RAISE EXCEPTION 'same_driver';
  END IF;

  IF v_delivery.status NOT IN ('assigned', 'arrived_at_store') THEN
    RAISE EXCEPTION 'not_transferable_status';
  END IF;

  IF v_delivery.proof_image_url IS NOT NULL
     AND length(trim(v_delivery.proof_image_url)) > 0 THEN
    RAISE EXCEPTION 'proof_exists';
  END IF;

  SELECT COUNT(*)::int INTO v_proof_count
  FROM public.delivery_proofs dp
  WHERE dp.delivery_id = v_delivery.id;

  IF v_proof_count > 0 THEN
    RAISE EXCEPTION 'proof_exists';
  END IF;

  SELECT d.id, d.status, d.approved_for_all_merchants
  INTO v_new_driver
  FROM public.drivers d
  WHERE d.id = p_new_driver_id;

  IF v_new_driver.id IS NULL THEN
    RAISE EXCEPTION 'driver_not_found';
  END IF;

  IF v_new_driver.status <> 'active' THEN
    RAISE EXCEPTION 'driver_not_available';
  END IF;

  IF v_role <> 'admin' AND NOT COALESCE(v_new_driver.approved_for_all_merchants, false) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.merchant_drivers md
      WHERE md.merchant_id = v_order.merchant_id
        AND md.driver_id = p_new_driver_id
    ) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
  END IF;

  v_delivery_id := v_delivery.id;
  v_created_at := v_delivery.created_at;
  v_pickup_location := v_delivery.pickup_location;
  v_delivery_location := v_delivery.delivery_location;

  DELETE FROM public.deliveries d WHERE d.id = v_delivery.id;

  INSERT INTO public.deliveries (
    id,
    order_id,
    driver_id,
    status,
    assigned_at,
    created_at,
    pickup_location,
    delivery_location,
    arrived_at_store_at,
    picked_up_at,
    arrived_at_customer_at,
    delivered_at,
    failed_at,
    failure_note,
    proof_image_url
  ) VALUES (
    v_delivery_id,
    p_order_id,
    p_new_driver_id,
    'assigned',
    v_now,
    v_created_at,
    v_pickup_location,
    v_delivery_location,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
  );

  UPDATE public.orders o
  SET
    driver_id = p_new_driver_id,
    status = 'driver_assigned'
  WHERE o.id = p_order_id;

  INSERT INTO public.order_status_history (
    order_id,
    status,
    changed_by,
    note
  ) VALUES (
    p_order_id,
    'driver_assigned',
    v_user_id,
    NULLIF(trim(p_history_note), '')
  );

  delivery_id := v_delivery_id;
  order_id := p_order_id;
  previous_driver_id := p_expected_current_driver_id;
  new_driver_id := p_new_driver_id;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_delivery_atomic(
  uuid,
  uuid,
  uuid,
  uuid,
  text
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.transfer_delivery_atomic(
  uuid,
  uuid,
  uuid,
  uuid,
  text
) FROM anon;

GRANT EXECUTE ON FUNCTION public.transfer_delivery_atomic(
  uuid,
  uuid,
  uuid,
  uuid,
  text
) TO authenticated;
