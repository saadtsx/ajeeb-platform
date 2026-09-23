-- Dedicated order status when a driver marks delivery as failed (not customer-cancelled).

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'delivery_failed';
