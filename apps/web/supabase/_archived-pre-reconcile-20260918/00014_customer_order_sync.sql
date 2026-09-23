-- Customer order sync: driver delivery steps visible on customer timeline + realtime

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'arrived_at_store';

-- Enable Supabase Realtime for live customer order updates
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
