-- Notify the merchant owner when a customer places an order for their store.
-- Each vendor order is a distinct row on public.orders, so mixed-cart checkouts
-- already create one notification per vendor.

CREATE OR REPLACE FUNCTION public.notify_merchant_on_order_placed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner UUID;
  v_locale TEXT;
BEGIN
  SELECT m.owner_user_id INTO v_owner
  FROM public.merchants m
  WHERE m.id = NEW.merchant_id;

  IF v_owner IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT u.locale INTO v_locale
  FROM public.users u
  WHERE u.id = v_owner;

  IF COALESCE(v_locale, 'ar') = 'en' THEN
    PERFORM public.insert_notification(
      v_owner,
      'New order received',
      'Order ' || COALESCE(NEW.order_number, '') || ' is waiting for you to accept and assign a driver.',
      jsonb_build_object('order_id', NEW.id)
    );
  ELSE
    PERFORM public.insert_notification(
      v_owner,
      'طلب جديد',
      'الطلب ' || COALESCE(NEW.order_number, '') || ' بانتظار قبولك وتعيين سائق التوصيل.',
      jsonb_build_object('order_id', NEW.id)
    );
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_notify_merchant_on_insert ON public.orders;
CREATE TRIGGER orders_notify_merchant_on_insert
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_merchant_on_order_placed();
