-- drivers.merchant_id is the one-to-many owner. Drop the redundant join table.

DROP TRIGGER IF EXISTS drivers_sync_merchant_link ON public.drivers;
DROP TRIGGER IF EXISTS merchant_drivers_sync_driver_owner ON public.merchant_drivers;
DROP FUNCTION IF EXISTS public.sync_driver_merchant_link();

DROP POLICY IF EXISTS drivers_merchant_read ON public.drivers;
CREATE POLICY drivers_merchant_read ON public.drivers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = drivers.merchant_id AND m.owner_user_id = auth.uid()
    )
    OR approved_for_all_merchants = true
  );

DROP POLICY IF EXISTS driver_shifts_merchant_select ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_select ON public.driver_shifts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      JOIN public.merchants m ON m.id = d.merchant_id
      WHERE d.id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_insert ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_insert ON public.driver_shifts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.drivers d
      JOIN public.merchants m ON m.id = d.merchant_id
      WHERE d.id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_update ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_update ON public.driver_shifts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      JOIN public.merchants m ON m.id = d.merchant_id
      WHERE d.id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_shifts_merchant_delete ON public.driver_shifts;
CREATE POLICY driver_shifts_merchant_delete ON public.driver_shifts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.drivers d
      JOIN public.merchants m ON m.id = d.merchant_id
      WHERE d.id = driver_shifts.driver_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS driver_documents_storage_merchant_select ON storage.objects;
CREATE POLICY driver_documents_storage_merchant_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'driver-documents'
    AND EXISTS (
      SELECT 1 FROM public.drivers d
      JOIN public.merchants m ON m.id = d.merchant_id
      WHERE m.owner_user_id = auth.uid()
        AND (
          d.license_url = name
          OR d.id_proof_url = name
          OR name LIKE (d.id::text || '/%')
        )
    )
  );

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

  SELECT d.id, d.status, d.approved_for_all_merchants, d.merchant_id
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
    IF v_new_driver.merchant_id IS DISTINCT FROM v_order.merchant_id THEN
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

DROP TABLE IF EXISTS public.merchant_drivers;
