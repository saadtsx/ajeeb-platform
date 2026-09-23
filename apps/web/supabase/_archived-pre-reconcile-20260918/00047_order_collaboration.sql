-- Merchant–customer order chat, substitutions, and live item edits during preparation.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_action_required BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS below_min_order BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.order_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'merchant')),
  kind TEXT NOT NULL CHECK (kind IN (
    'text',
    'qty_issue',
    'item_updated',
    'item_added',
    'item_removed',
    'substitution_proposed',
    'substitution_accepted',
    'substitution_rejected',
    'below_min_order',
    'min_order_met'
  )),
  body TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_messages_order_id_created_idx
  ON public.order_messages (order_id, created_at);

ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS order_messages_select ON public.order_messages;
CREATE POLICY order_messages_select ON public.order_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS order_messages_insert ON public.order_messages;
CREATE POLICY order_messages_insert ON public.order_messages FOR INSERT
  WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          (sender_role = 'customer' AND o.customer_id = auth.uid())
          OR (
            sender_role = 'merchant'
            AND EXISTS (
              SELECT 1 FROM public.merchants m
              WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS order_change_requests_select ON public.order_change_requests;
CREATE POLICY order_change_requests_select ON public.order_change_requests FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS order_change_requests_insert ON public.order_change_requests;
CREATE POLICY order_change_requests_insert ON public.order_change_requests FOR INSERT
  WITH CHECK (
    requested_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.merchants m ON m.id = o.merchant_id
      WHERE o.id = order_id AND m.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_change_requests_update ON public.order_change_requests;
CREATE POLICY order_change_requests_update ON public.order_change_requests FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.merchants m
            WHERE m.id = o.merchant_id AND m.owner_user_id = auth.uid()
          )
        )
    )
  );

CREATE OR REPLACE FUNCTION public.recalculate_order_totals(p_order_id UUID)
RETURNS TABLE (
  subtotal_sar NUMERIC,
  total_sar NUMERIC,
  below_min_order BOOLEAN,
  min_order_sar NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subtotal NUMERIC(10, 2);
  v_delivery NUMERIC(10, 2);
  v_min NUMERIC(10, 2);
  v_total NUMERIC(10, 2);
  v_below BOOLEAN;
BEGIN
  SELECT COALESCE(SUM(oi.line_total_sar), 0)
    INTO v_subtotal
  FROM public.order_items oi
  WHERE oi.order_id = p_order_id;

  SELECT o.delivery_fee_sar, m.min_order_sar
    INTO v_delivery, v_min
  FROM public.orders o
  JOIN public.merchants m ON m.id = o.merchant_id
  WHERE o.id = p_order_id;

  IF v_delivery IS NULL THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  v_total := v_subtotal + COALESCE(v_delivery, 0);
  v_below := v_subtotal < COALESCE(v_min, 0);

  UPDATE public.orders o
  SET
    subtotal_sar = v_subtotal,
    total_sar = v_total,
    below_min_order = v_below
  WHERE o.id = p_order_id;

  RETURN QUERY SELECT v_subtotal, v_total, v_below, COALESCE(v_min, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.recalculate_order_totals(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_order_totals(uuid) TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'order_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'order_change_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_change_requests;
  END IF;
END $$;

ALTER TABLE public.order_messages REPLICA IDENTITY FULL;
ALTER TABLE public.order_change_requests REPLICA IDENTITY FULL;
