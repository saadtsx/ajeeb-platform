-- Ajeeb MVP initial schema
-- Run in Supabase SQL editor or via supabase db push

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS postgis;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM ('customer', 'merchant', 'driver', 'admin');
CREATE TYPE public.merchant_status AS ENUM ('pending', 'active', 'suspended', 'rejected');
CREATE TYPE public.driver_status AS ENUM ('pending', 'active', 'suspended');
CREATE TYPE public.order_status AS ENUM (
  'pending',
  'accepted',
  'rejected',
  'preparing',
  'ready_for_pickup',
  'out_for_delivery',
  'delivered',
  'cancelled'
);
CREATE TYPE public.payment_method AS ENUM ('cash_on_delivery', 'pos_on_delivery');
CREATE TYPE public.product_source AS ENUM ('master', 'custom');
CREATE TYPE public.subscription_status AS ENUM ('trial', 'active', 'past_due', 'cancelled');
CREATE TYPE public.subscription_plan AS ENUM ('monthly', 'yearly');
CREATE TYPE public.change_request_status AS ENUM ('pending', 'accepted', 'rejected');
CREATE TYPE public.notification_channel AS ENUM ('in_app', 'sms', 'email', 'whatsapp');
CREATE TYPE public.lead_status AS ENUM ('new', 'contacted', 'converted', 'dismissed');

-- ---------------------------------------------------------------------------
-- Updated-at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Users (extends auth.users)
-- ---------------------------------------------------------------------------
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'customer',
  phone TEXT,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Sync profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, phone, email, full_name)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Customer addresses
-- ---------------------------------------------------------------------------
CREATE TABLE public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX customer_addresses_user_id_idx ON public.customer_addresses(user_id);
CREATE INDEX customer_addresses_location_idx ON public.customer_addresses USING GIST(location);

CREATE TRIGGER customer_addresses_updated_at
  BEFORE UPDATE ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT,
  description_en TEXT,
  icon_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Merchants
-- ---------------------------------------------------------------------------
CREATE TABLE public.merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  business_name TEXT NOT NULL,
  business_name_ar TEXT,
  description TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  city TEXT NOT NULL,
  address_line TEXT,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  service_radius_km INT NOT NULL DEFAULT 10 CHECK (service_radius_km IN (5, 10, 15, 20)),
  delivery_fee_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  min_order_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  logo_url TEXT,
  status public.merchant_status NOT NULL DEFAULT 'pending',
  national_id_url TEXT,
  shop_registration_url TEXT,
  admin_note TEXT,
  is_subscription_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX merchants_owner_user_id_idx ON public.merchants(owner_user_id);
CREATE INDEX merchants_status_idx ON public.merchants(status);
CREATE INDEX merchants_location_idx ON public.merchants USING GIST(location);

CREATE TRIGGER merchants_updated_at
  BEFORE UPDATE ON public.merchants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Merchant hours
-- ---------------------------------------------------------------------------
CREATE TABLE public.merchant_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  opens_at TIME NOT NULL,
  closes_at TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, day_of_week)
);

-- ---------------------------------------------------------------------------
-- Drivers
-- ---------------------------------------------------------------------------
CREATE TABLE public.drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  vehicle_type TEXT,
  license_url TEXT,
  status public.driver_status NOT NULL DEFAULT 'pending',
  is_available BOOLEAN NOT NULL DEFAULT false,
  current_location GEOGRAPHY(POINT, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX drivers_user_id_idx ON public.drivers(user_id);
CREATE INDEX drivers_current_location_idx ON public.drivers USING GIST(current_location);

CREATE TRIGGER drivers_updated_at
  BEFORE UPDATE ON public.drivers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Product master (admin catalog)
-- ---------------------------------------------------------------------------
CREATE TABLE public.product_master (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  sku TEXT UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT,
  description_en TEXT,
  image_url TEXT,
  base_unit TEXT DEFAULT 'piece',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX product_master_category_id_idx ON public.product_master(category_id);

CREATE TRIGGER product_master_updated_at
  BEFORE UPDATE ON public.product_master
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Merchant products
-- ---------------------------------------------------------------------------
CREATE TABLE public.merchant_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  product_master_id UUID REFERENCES public.product_master(id) ON DELETE SET NULL,
  source public.product_source NOT NULL DEFAULT 'custom',
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT,
  price_sar NUMERIC(10, 2) NOT NULL CHECK (price_sar >= 0),
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  stock_qty INT NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  is_available BOOLEAN NOT NULL DEFAULT true,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX merchant_products_merchant_id_idx ON public.merchant_products(merchant_id);
CREATE INDEX merchant_products_master_id_idx ON public.merchant_products(product_master_id);

CREATE TRIGGER merchant_products_updated_at
  BEFORE UPDATE ON public.merchant_products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Orders (one merchant per order — enforced by merchant_id on order)
-- ---------------------------------------------------------------------------
CREATE SEQUENCE public.order_number_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'AJB-' || LPAD(nextval('public.order_number_seq')::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE DEFAULT public.generate_order_number(),
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE RESTRICT,
  delivery_address_id UUID REFERENCES public.customer_addresses(id) ON DELETE SET NULL,
  delivery_location GEOGRAPHY(POINT, 4326),
  delivery_address_text TEXT NOT NULL,
  status public.order_status NOT NULL DEFAULT 'pending',
  payment_method public.payment_method NOT NULL DEFAULT 'cash_on_delivery',
  subtotal_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  delivery_fee_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_sar NUMERIC(10, 2) NOT NULL DEFAULT 0,
  customer_note TEXT,
  merchant_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_customer_id_idx ON public.orders(customer_id);
CREATE INDEX orders_merchant_id_idx ON public.orders(merchant_id);
CREATE INDEX orders_status_idx ON public.orders(status);
CREATE INDEX orders_created_at_idx ON public.orders(created_at DESC);

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Order items
-- ---------------------------------------------------------------------------
CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  merchant_product_id UUID NOT NULL REFERENCES public.merchant_products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  unit_price_sar NUMERIC(10, 2) NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  line_total_sar NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_items_order_id_idx ON public.order_items(order_id);

-- ---------------------------------------------------------------------------
-- Order change requests (merchant proposes modifications)
-- ---------------------------------------------------------------------------
CREATE TABLE public.order_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status public.change_request_status NOT NULL DEFAULT 'pending',
  message TEXT NOT NULL,
  proposed_items JSONB,
  customer_response TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_change_requests_order_id_idx ON public.order_change_requests(order_id);

CREATE TRIGGER order_change_requests_updated_at
  BEFORE UPDATE ON public.order_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Order status history
-- ---------------------------------------------------------------------------
CREATE TABLE public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status public.order_status NOT NULL,
  changed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_status_history_order_id_idx ON public.order_status_history(order_id);

-- ---------------------------------------------------------------------------
-- Deliveries
-- ---------------------------------------------------------------------------
CREATE TABLE public.deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES public.drivers(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  pickup_location GEOGRAPHY(POINT, 4326),
  delivery_location GEOGRAPHY(POINT, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX deliveries_driver_id_idx ON public.deliveries(driver_id);

CREATE TRIGGER deliveries_updated_at
  BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Delivery proofs
-- ---------------------------------------------------------------------------
CREATE TABLE public.delivery_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE RESTRICT,
  image_url TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX delivery_proofs_delivery_id_idx ON public.delivery_proofs(delivery_id);

-- ---------------------------------------------------------------------------
-- Subscriptions (merchant billing — no payment gateway in MVP)
-- ---------------------------------------------------------------------------
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  plan public.subscription_plan NOT NULL DEFAULT 'monthly',
  status public.subscription_status NOT NULL DEFAULT 'trial',
  price_sar NUMERIC(10, 2) NOT NULL DEFAULT 100,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  renewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX subscriptions_merchant_id_idx ON public.subscriptions(merchant_id);

CREATE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Merchant leads (admin pipeline)
-- ---------------------------------------------------------------------------
CREATE TABLE public.merchant_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  city TEXT,
  notes TEXT,
  status public.lead_status NOT NULL DEFAULT 'new',
  converted_merchant_id UUID REFERENCES public.merchants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER merchant_leads_updated_at
  BEFORE UPDATE ON public.merchant_leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel public.notification_channel NOT NULL DEFAULT 'in_app',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_id_idx ON public.notifications(user_id);
CREATE INDEX notifications_unread_idx ON public.notifications(user_id) WHERE read_at IS NULL;

-- ---------------------------------------------------------------------------
-- Geo: nearby merchants (PostGIS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_nearby_merchants(
  user_lat DOUBLE PRECISION,
  user_lng DOUBLE PRECISION,
  max_results INT DEFAULT 50
)
RETURNS TABLE (
  id UUID,
  business_name TEXT,
  city TEXT,
  service_radius_km INT,
  delivery_fee_sar NUMERIC,
  distance_km DOUBLE PRECISION,
  logo_url TEXT
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    m.id,
    m.business_name,
    m.city,
    m.service_radius_km,
    m.delivery_fee_sar,
    ST_Distance(
      m.location,
      ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography
    ) / 1000.0 AS distance_km,
    m.logo_url
  FROM public.merchants m
  WHERE m.status = 'active'
    AND m.is_subscription_active = true
    AND ST_DWithin(
      m.location,
      ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography,
      m.service_radius_km * 1000
    )
  ORDER BY distance_km
  LIMIT max_results;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security (baseline — tighten per role in follow-up)
-- ---------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users: read/update own profile
CREATE POLICY users_select_own ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY users_update_own ON public.users FOR UPDATE USING (auth.uid() = id);

-- Customer addresses: own rows
CREATE POLICY addresses_select_own ON public.customer_addresses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY addresses_insert_own ON public.customer_addresses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY addresses_update_own ON public.customer_addresses FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY addresses_delete_own ON public.customer_addresses FOR DELETE USING (auth.uid() = user_id);

-- Public read for active categories and master products
CREATE POLICY categories_public_read ON public.categories FOR SELECT USING (is_active = true);
CREATE POLICY product_master_public_read ON public.product_master FOR SELECT USING (is_active = true);

-- Active merchants visible to authenticated users (nearby filter in app)
CREATE POLICY merchants_public_read ON public.merchants FOR SELECT USING (status = 'active');

-- Merchant products from active merchants
CREATE POLICY merchant_products_public_read ON public.merchant_products FOR SELECT
  USING (
    is_available = true
    AND EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.status = 'active'
    )
  );

-- Orders: customer sees own; merchant sees own store (via owner)
CREATE POLICY orders_customer_select ON public.orders FOR SELECT USING (auth.uid() = customer_id);
CREATE POLICY orders_merchant_select ON public.orders FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = merchant_id AND m.owner_user_id = auth.uid()
    )
  );

-- Notifications: own only
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
