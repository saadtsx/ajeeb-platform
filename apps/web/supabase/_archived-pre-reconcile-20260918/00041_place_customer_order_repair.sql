-- Repair place_customer_order: 00028 changed the return type with CREATE OR REPLACE,
-- which PostgreSQL rejects. Drop + recreate so the RPC (with is_new) and EXECUTE grant
-- are guaranteed present, then reload PostgREST schema cache.

DROP FUNCTION IF EXISTS public.place_customer_order(uuid, uuid, jsonb, text, text);

CREATE FUNCTION public.place_customer_order(
  p_merchant_id UUID,
  p_address_id UUID,
  p_items JSONB,
  p_customer_note TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS TABLE (order_id UUID, order_number TEXT, is_new BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $function$
DECLARE
  v_user_id UUID;
  v_role public.user_role;
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
  v_address_line TEXT;
  v_city TEXT;
  v_address_text TEXT;
  v_order_id UUID;
  v_order_number TEXT;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_fee NUMERIC(10, 2);
  v_total NUMERIC(10, 2);
  v_min_order NUMERIC(10, 2);
  v_free_threshold NUMERIC(10, 2);
  v_merchant_status public.merchant_status;
  v_subscription_active BOOLEAN;
  v_item RECORD;
  v_product RECORD;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_qty INT;
  v_lines JSONB := '[]'::jsonb;
  v_line JSONB;
  v_updated_rows INT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT u.role INTO v_role FROM public.users u WHERE u.id = v_user_id;
  IF v_role IS NULL OR v_role <> 'customer' THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext(trim(p_idempotency_key)));

    SELECT o.id, o.order_number
    INTO v_order_id, v_order_number
    FROM public.orders o
    WHERE o.customer_id = v_user_id
      AND o.idempotency_key = p_idempotency_key
    LIMIT 1;

    IF v_order_id IS NOT NULL THEN
      order_id := v_order_id;
      order_number := v_order_number;
      is_new := false;
      RETURN NEXT;
      RETURN;
    END IF;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'cart_empty';
  END IF;

  IF p_address_id IS NULL THEN
    RAISE EXCEPTION 'no_address';
  END IF;

  SELECT ca.address_line, ca.city,
         ST_Y(ca.location::geometry), ST_X(ca.location::geometry)
  INTO v_address_line, v_city, v_lat, v_lng
  FROM public.customer_addresses ca
  WHERE ca.id = p_address_id AND ca.user_id = v_user_id;

  IF v_address_line IS NULL OR v_lat IS NULL OR v_lng IS NULL THEN
    RAISE EXCEPTION 'invalid_address';
  END IF;

  v_address_text := v_address_line;
  IF v_city IS NOT NULL AND length(trim(v_city)) > 0 THEN
    v_address_text := v_address_text || ', ' || v_city;
  END IF;

  IF NOT public.is_within_merchant_radius(p_merchant_id, v_lat, v_lng) THEN
    RAISE EXCEPTION 'outside_radius';
  END IF;

  IF NOT public.is_merchant_open(p_merchant_id) THEN
    RAISE EXCEPTION 'merchant_closed';
  END IF;

  SELECT
    m.status,
    m.is_subscription_active,
    m.delivery_fee_sar,
    m.min_order_sar,
    m.free_delivery_threshold_sar
  INTO
    v_merchant_status,
    v_subscription_active,
    v_delivery_fee,
    v_min_order,
    v_free_threshold
  FROM public.merchants m
  WHERE m.id = p_merchant_id;

  IF v_merchant_status IS NULL
    OR v_merchant_status <> 'active'
    OR NOT COALESCE(v_subscription_active, false) THEN
    RAISE EXCEPTION 'merchant_unavailable';
  END IF;

  FOR v_item IN
    SELECT
      (elem->>'product_id')::uuid AS product_id,
      SUM((elem->>'quantity')::int) AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    WHERE elem ? 'product_id' AND elem ? 'quantity'
    GROUP BY 1
    ORDER BY 1
  LOOP
    v_qty := v_item.quantity;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;

    SELECT
      mp.id,
      mp.merchant_id,
      mp.name_ar,
      mp.name_en,
      mp.price_sar,
      mp.discount_percent,
      mp.stock_qty,
      mp.is_available
    INTO v_product
    FROM public.merchant_products mp
    WHERE mp.id = v_item.product_id
      AND mp.merchant_id = p_merchant_id
    FOR UPDATE;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;

    IF NOT v_product.is_available OR v_product.stock_qty < v_qty THEN
      RAISE EXCEPTION 'insufficient_stock:%', COALESCE(v_product.name_en, v_product.name_ar);
    END IF;

    UPDATE public.merchant_products mp
    SET
      stock_qty = mp.stock_qty - v_qty,
      is_available = (mp.stock_qty - v_qty) > 0
    WHERE mp.id = v_product.id
      AND mp.merchant_id = p_merchant_id
      AND mp.is_available = true
      AND mp.stock_qty >= v_qty;

    GET DIAGNOSTICS v_updated_rows = ROW_COUNT;
    IF v_updated_rows <> 1 THEN
      RAISE EXCEPTION 'insufficient_stock:%', COALESCE(v_product.name_en, v_product.name_ar);
    END IF;

    v_unit_price := v_product.price_sar * (1 - COALESCE(v_product.discount_percent, 0) / 100);
    v_line_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    v_line := jsonb_build_object(
      'merchant_product_id', v_product.id,
      'product_name', COALESCE(v_product.name_en, v_product.name_ar),
      'unit_price_sar', v_unit_price,
      'quantity', v_qty,
      'line_total_sar', v_line_total
    );
    v_lines := v_lines || jsonb_build_array(v_line);
  END LOOP;

  IF v_lines IS NULL OR jsonb_array_length(v_lines) = 0 THEN
    RAISE EXCEPTION 'product_unavailable';
  END IF;

  IF v_subtotal < v_min_order THEN
    RAISE EXCEPTION 'minimum_order:%', v_min_order::text;
  END IF;

  IF v_free_threshold > 0 AND v_subtotal >= v_free_threshold THEN
    v_delivery_fee := 0;
  END IF;
  v_total := v_subtotal + v_delivery_fee;

  INSERT INTO public.orders (
      customer_id,
      merchant_id,
      delivery_address_id,
      delivery_address_text,
      delivery_location,
      status,
      payment_method,
      subtotal_sar,
      delivery_fee_sar,
      total_sar,
      customer_note,
      idempotency_key
    ) VALUES (
      v_user_id,
      p_merchant_id,
      p_address_id,
      v_address_text,
      public.make_geography_point(v_lat, v_lng),
      'pending',
      'cash_or_pos_on_delivery',
      v_subtotal,
      v_delivery_fee,
      v_total,
      NULLIF(trim(p_customer_note), ''),
      NULLIF(trim(p_idempotency_key), '')
    )
    RETURNING id, orders.order_number INTO v_order_id, v_order_number;

  FOR v_line IN SELECT value FROM jsonb_array_elements(v_lines) AS value
  LOOP
    INSERT INTO public.order_items (
      order_id,
      merchant_product_id,
      product_name,
      unit_price_sar,
      quantity,
      line_total_sar
    ) VALUES (
      v_order_id,
      (v_line->>'merchant_product_id')::uuid,
      v_line->>'product_name',
      (v_line->>'unit_price_sar')::numeric,
      (v_line->>'quantity')::int,
      (v_line->>'line_total_sar')::numeric
    );
  END LOOP;

  INSERT INTO public.order_status_history (
    order_id,
    status,
    changed_by,
    note
  ) VALUES (
    v_order_id,
    'placed',
    v_user_id,
    'Order placed by customer'
  );

  order_id := v_order_id;
  order_number := v_order_number;
  is_new := true;
  RETURN NEXT;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.place_customer_order(
  uuid,
  uuid,
  jsonb,
  text,
  text
) TO authenticated;

NOTIFY pgrst, 'reload schema';
