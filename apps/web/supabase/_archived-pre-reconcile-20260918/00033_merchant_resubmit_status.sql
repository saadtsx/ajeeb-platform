-- Allow rejected merchants to return to pending after resubmitting documents.
-- Service-role updates (auth.uid() is null) may also change status.

CREATE OR REPLACE FUNCTION public.guard_merchant_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = auth.uid() AND u.role = 'admin'
  ) THEN
    RETURN NEW;
  END IF;

  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'cannot_change_owner';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      OLD.status = 'rejected'
      AND NEW.status = 'pending'
      AND NEW.owner_user_id = auth.uid()
    ) THEN
      NEW.status := OLD.status;
    END IF;
  END IF;

  IF NEW.is_subscription_active IS DISTINCT FROM OLD.is_subscription_active THEN
    NEW.is_subscription_active := OLD.is_subscription_active;
  END IF;

  RETURN NEW;
END;
$$;
