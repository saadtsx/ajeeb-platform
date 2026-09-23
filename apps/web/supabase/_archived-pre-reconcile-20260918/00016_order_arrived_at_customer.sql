-- Customer order timeline: show "Arrived at customer" as its own order step.
-- Must be in its own migration: PostgreSQL forbids using a new enum value
-- in the same transaction that adds it.

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'arrived_at_customer';
