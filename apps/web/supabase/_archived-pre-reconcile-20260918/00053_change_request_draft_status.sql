-- Merchant can stage stock issues while picking, then notify the customer once.

ALTER TYPE public.change_request_status ADD VALUE IF NOT EXISTS 'draft';
