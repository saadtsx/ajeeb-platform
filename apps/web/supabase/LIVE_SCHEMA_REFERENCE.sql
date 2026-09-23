-- LIVE SCHEMA REFERENCE — generated 2026-09-18 via read-only introspection
-- (Supabase Management API, no Docker/pg_dump available in this environment)
-- This is a REFERENCE SNAPSHOT of what is actually live in production right now.
-- It is NOT a migration file and must not be applied anywhere.
-- Verify against a real `supabase db pull` (needs Docker) before treating as authoritative DDL.

-- ============================================================
-- TABLE: public.categories
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  description_ar text,
  description_en text,
  icon_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on categories
-- categories_pkey: PRIMARY KEY (id)
-- categories_slug_key: UNIQUE (slug)

-- indexes on categories
CREATE UNIQUE INDEX categories_pkey ON public.categories USING btree (id);
CREATE UNIQUE INDEX categories_slug_key ON public.categories USING btree (slug);

-- RLS policies on categories
-- POLICY categories_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY categories_merchant_write (ALL)
--   USING: (current_user_role() = ANY (ARRAY['merchant'::user_role, 'admin'::user_role]))
--   WITH CHECK: (current_user_role() = ANY (ARRAY['merchant'::user_role, 'admin'::user_role]))
-- POLICY categories_public_read (SELECT)
--   USING: (is_active = true)


-- ============================================================
-- TABLE: public.customer_addresses
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.customer_addresses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL,
  address_line text NOT NULL,
  city text,
  location USER-DEFINED NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on customer_addresses
-- customer_addresses_pkey: PRIMARY KEY (id)
-- customer_addresses_user_id_fkey: FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE

-- indexes on customer_addresses
CREATE INDEX customer_addresses_location_idx ON public.customer_addresses USING gist (location);
CREATE UNIQUE INDEX customer_addresses_pkey ON public.customer_addresses USING btree (id);
CREATE INDEX customer_addresses_user_id_idx ON public.customer_addresses USING btree (user_id);

-- RLS policies on customer_addresses
-- POLICY addresses_delete_own (DELETE)
--   USING: (auth.uid() = user_id)
-- POLICY addresses_insert_own (INSERT)
--   WITH CHECK: (auth.uid() = user_id)
-- POLICY addresses_select_own (SELECT)
--   USING: (auth.uid() = user_id)
-- POLICY addresses_update_own (UPDATE)
--   USING: (auth.uid() = user_id)


-- ============================================================
-- TABLE: public.deliveries
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.deliveries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  driver_id uuid,
  assigned_at timestamp with time zone,
  picked_up_at timestamp with time zone,
  delivered_at timestamp with time zone,
  pickup_location USER-DEFINED,
  delivery_location USER-DEFINED,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  status USER-DEFINED NOT NULL DEFAULT 'assigned'::delivery_status,
  proof_image_url text,
  arrived_at_store_at timestamp with time zone,
  arrived_at_customer_at timestamp with time zone,
  failed_at timestamp with time zone,
  failure_note text
);

-- constraints on deliveries
-- deliveries_driver_id_fkey: FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
-- deliveries_order_id_fkey: FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
-- deliveries_order_id_key: UNIQUE (order_id)
-- deliveries_pkey: PRIMARY KEY (id)

-- indexes on deliveries
CREATE INDEX deliveries_driver_id_idx ON public.deliveries USING btree (driver_id);
CREATE UNIQUE INDEX deliveries_order_id_key ON public.deliveries USING btree (order_id);
CREATE UNIQUE INDEX deliveries_pkey ON public.deliveries USING btree (id);
CREATE INDEX deliveries_status_idx ON public.deliveries USING btree (status);

-- RLS policies on deliveries
-- POLICY deliveries_admin_delete (DELETE)
--   USING: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
-- POLICY deliveries_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY deliveries_driver_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = deliveries.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY deliveries_driver_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = deliveries.driver_id) AND (d.user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = deliveries.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY deliveries_merchant_delete (DELETE)
--   USING: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = deliveries.order_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY deliveries_merchant_insert (INSERT)
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = deliveries.order_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY deliveries_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = deliveries.order_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY deliveries_merchant_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = deliveries.order_id) AND (m.owner_user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = deliveries.order_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.delivery_proofs
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.delivery_proofs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL,
  driver_id uuid NOT NULL,
  image_url text NOT NULL,
  note text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on delivery_proofs
-- delivery_proofs_delivery_id_fkey: FOREIGN KEY (delivery_id) REFERENCES deliveries(id) ON DELETE CASCADE
-- delivery_proofs_driver_id_fkey: FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE RESTRICT
-- delivery_proofs_pkey: PRIMARY KEY (id)

-- indexes on delivery_proofs
CREATE INDEX delivery_proofs_delivery_id_idx ON public.delivery_proofs USING btree (delivery_id);
CREATE UNIQUE INDEX delivery_proofs_pkey ON public.delivery_proofs USING btree (id);

-- RLS policies on delivery_proofs
-- POLICY delivery_proofs_driver_insert (INSERT)
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = delivery_proofs.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY delivery_proofs_driver_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = delivery_proofs.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY delivery_proofs_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM ((deliveries del
     JOIN orders o ON ((o.id = del.order_id)))
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((del.id = delivery_proofs.delivery_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.driver_shifts
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.driver_shifts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL,
  day_of_week smallint,
  shift_date date,
  start_time time without time zone NOT NULL,
  end_time time without time zone NOT NULL,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  start_date date,
  end_date date
);

-- constraints on driver_shifts
-- driver_shifts_check: CHECK (((day_of_week IS NULL) OR (shift_date IS NULL)))
-- driver_shifts_created_by_fkey: FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
-- driver_shifts_day_of_week_check: CHECK (((day_of_week >= 0) AND (day_of_week <= 6)))
-- driver_shifts_driver_id_fkey: FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
-- driver_shifts_pkey: PRIMARY KEY (id)

-- indexes on driver_shifts
CREATE INDEX driver_shifts_date_idx ON public.driver_shifts USING btree (driver_id, shift_date);
CREATE INDEX driver_shifts_day_idx ON public.driver_shifts USING btree (driver_id, day_of_week);
CREATE INDEX driver_shifts_driver_id_idx ON public.driver_shifts USING btree (driver_id);
CREATE UNIQUE INDEX driver_shifts_pkey ON public.driver_shifts USING btree (id);
CREATE INDEX driver_shifts_range_idx ON public.driver_shifts USING btree (driver_id, start_date, end_date);

-- RLS policies on driver_shifts
-- POLICY driver_shifts_admin_all (ALL)
--   USING: (current_user_role() = 'admin'::user_role)
--   WITH CHECK: (current_user_role() = 'admin'::user_role)
-- POLICY driver_shifts_driver_all (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = driver_shifts.driver_id) AND (d.user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = driver_shifts.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY driver_shifts_merchant_delete (DELETE)
--   USING: (EXISTS ( SELECT 1
   FROM (drivers d
     JOIN merchants m ON ((m.id = d.merchant_id)))
  WHERE ((d.id = driver_shifts.driver_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY driver_shifts_merchant_insert (INSERT)
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM (drivers d
     JOIN merchants m ON ((m.id = d.merchant_id)))
  WHERE ((d.id = driver_shifts.driver_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY driver_shifts_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM (drivers d
     JOIN merchants m ON ((m.id = d.merchant_id)))
  WHERE ((d.id = driver_shifts.driver_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY driver_shifts_merchant_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM (drivers d
     JOIN merchants m ON ((m.id = d.merchant_id)))
  WHERE ((d.id = driver_shifts.driver_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.drivers
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.drivers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  vehicle_type text,
  license_url text,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::driver_status,
  is_available boolean NOT NULL DEFAULT false,
  current_location USER-DEFINED,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  approved_for_all_merchants boolean NOT NULL DEFAULT false,
  unavailable_reason text,
  manual_off_since timestamp with time zone,
  id_proof_url text,
  id_proof_type text,
  merchant_id uuid
);

-- constraints on drivers
-- drivers_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE SET NULL
-- drivers_pkey: PRIMARY KEY (id)
-- drivers_user_id_fkey: FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
-- drivers_user_id_key: UNIQUE (user_id)

-- indexes on drivers
CREATE INDEX drivers_current_location_idx ON public.drivers USING gist (current_location);
CREATE INDEX drivers_merchant_id_idx ON public.drivers USING btree (merchant_id);
CREATE UNIQUE INDEX drivers_pkey ON public.drivers USING btree (id);
CREATE INDEX drivers_user_id_idx ON public.drivers USING btree (user_id);
CREATE UNIQUE INDEX drivers_user_id_key ON public.drivers USING btree (user_id);

-- RLS policies on drivers
-- POLICY drivers_admin_all (ALL)
--   USING: (current_user_role() = 'admin'::user_role)
--   WITH CHECK: (current_user_role() = 'admin'::user_role)
-- POLICY drivers_merchant_read (SELECT)
--   USING: ((EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = drivers.merchant_id) AND (m.owner_user_id = auth.uid())))) OR (approved_for_all_merchants = true))
-- POLICY drivers_select_own (SELECT)
--   USING: (user_id = auth.uid())


-- ============================================================
-- TABLE: public.merchant_categories
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchant_categories (
  merchant_id uuid NOT NULL,
  category_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on merchant_categories
-- merchant_categories_category_id_fkey: FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
-- merchant_categories_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- merchant_categories_pkey: PRIMARY KEY (merchant_id, category_id)

-- indexes on merchant_categories
CREATE INDEX merchant_categories_category_id_idx ON public.merchant_categories USING btree (category_id);
CREATE UNIQUE INDEX merchant_categories_pkey ON public.merchant_categories USING btree (merchant_id, category_id);

-- RLS policies on merchant_categories
-- POLICY merchant_categories_admin_all (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
-- POLICY merchant_categories_owner_read (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_categories.merchant_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY merchant_categories_public_read (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_categories.merchant_id) AND (m.status = 'active'::merchant_status) AND (m.is_subscription_active = true))))


-- ============================================================
-- TABLE: public.merchant_hours
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchant_hours (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  day_of_week smallint NOT NULL,
  opens_at time without time zone NOT NULL,
  closes_at time without time zone NOT NULL,
  is_closed boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on merchant_hours
-- merchant_hours_day_of_week_check: CHECK (((day_of_week >= 0) AND (day_of_week <= 6)))
-- merchant_hours_merchant_id_day_of_week_key: UNIQUE (merchant_id, day_of_week)
-- merchant_hours_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- merchant_hours_pkey: PRIMARY KEY (id)

-- indexes on merchant_hours
CREATE UNIQUE INDEX merchant_hours_merchant_id_day_of_week_key ON public.merchant_hours USING btree (merchant_id, day_of_week);
CREATE UNIQUE INDEX merchant_hours_pkey ON public.merchant_hours USING btree (id);

-- RLS policies on merchant_hours
-- POLICY merchant_hours_public_read (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_hours.merchant_id) AND (((m.status = 'active'::merchant_status) AND (m.is_subscription_active = true)) OR (m.owner_user_id = auth.uid())))))


-- ============================================================
-- TABLE: public.merchant_leads
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchant_leads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_name text NOT NULL,
  contact_name text,
  phone text NOT NULL,
  email text,
  city text,
  notes text,
  status USER-DEFINED NOT NULL DEFAULT 'new'::lead_status,
  converted_merchant_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on merchant_leads
-- merchant_leads_converted_merchant_id_fkey: FOREIGN KEY (converted_merchant_id) REFERENCES merchants(id) ON DELETE SET NULL
-- merchant_leads_pkey: PRIMARY KEY (id)

-- indexes on merchant_leads
CREATE UNIQUE INDEX merchant_leads_pkey ON public.merchant_leads USING btree (id);


-- ============================================================
-- TABLE: public.merchant_products
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchant_products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  product_master_id uuid,
  source USER-DEFINED NOT NULL DEFAULT 'custom'::product_source,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  description text,
  price_sar numeric NOT NULL,
  discount_percent numeric NOT NULL DEFAULT 0,
  stock_qty integer NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  image_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  unit text NOT NULL DEFAULT 'piece'::text
);

-- constraints on merchant_products
-- merchant_products_discount_percent_check: CHECK (((discount_percent >= (0)::numeric) AND (discount_percent <= (100)::numeric)))
-- merchant_products_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- merchant_products_pkey: PRIMARY KEY (id)
-- merchant_products_price_sar_check: CHECK ((price_sar >= (0)::numeric))
-- merchant_products_product_master_id_fkey: FOREIGN KEY (product_master_id) REFERENCES product_master(id) ON DELETE SET NULL
-- merchant_products_stock_qty_check: CHECK ((stock_qty >= 0))

-- indexes on merchant_products
CREATE INDEX merchant_products_master_id_idx ON public.merchant_products USING btree (product_master_id);
CREATE INDEX merchant_products_merchant_id_idx ON public.merchant_products USING btree (merchant_id);
CREATE UNIQUE INDEX merchant_products_pkey ON public.merchant_products USING btree (id);

-- RLS policies on merchant_products
-- POLICY merchant_products_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY merchant_products_owner_all (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_products.merchant_id) AND (m.owner_user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_products.merchant_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY merchant_products_public_read (SELECT)
--   USING: ((is_available = true) AND (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_products.merchant_id) AND (m.status = 'active'::merchant_status) AND (m.is_subscription_active = true)))))


-- ============================================================
-- TABLE: public.merchant_shop_types
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchant_shop_types (
  merchant_id uuid NOT NULL,
  shop_type_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on merchant_shop_types
-- merchant_shop_types_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- merchant_shop_types_pkey: PRIMARY KEY (merchant_id, shop_type_id)
-- merchant_shop_types_shop_type_id_fkey: FOREIGN KEY (shop_type_id) REFERENCES shop_types(id) ON DELETE RESTRICT

-- indexes on merchant_shop_types
CREATE UNIQUE INDEX merchant_shop_types_pkey ON public.merchant_shop_types USING btree (merchant_id, shop_type_id);
CREATE INDEX merchant_shop_types_shop_type_id_idx ON public.merchant_shop_types USING btree (shop_type_id);

-- RLS policies on merchant_shop_types
-- POLICY merchant_shop_types_admin_all (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
-- POLICY merchant_shop_types_owner_read (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_shop_types.merchant_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY merchant_shop_types_public_read (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = merchant_shop_types.merchant_id) AND (m.status = 'active'::merchant_status) AND (m.is_subscription_active = true))))


-- ============================================================
-- TABLE: public.merchants
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.merchants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  business_name text NOT NULL,
  business_name_ar text,
  description text,
  phone text NOT NULL,
  email text,
  city text NOT NULL,
  address_line text,
  location USER-DEFINED NOT NULL,
  service_radius_km integer NOT NULL DEFAULT 10,
  delivery_fee_sar numeric NOT NULL DEFAULT 0,
  min_order_sar numeric NOT NULL DEFAULT 0,
  logo_url text,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::merchant_status,
  national_id_url text,
  shop_registration_url text,
  admin_note text,
  is_subscription_active boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  category_id uuid,
  rating numeric NOT NULL DEFAULT 4.50,
  free_delivery_threshold_sar numeric NOT NULL DEFAULT 0,
  avg_delivery_minutes integer NOT NULL DEFAULT 45,
  commercial_registration_number text,
  owner_id_type text,
  shop_registration_type text,
  address_proof_url text,
  municipal_license_url text,
  shop_outside_photo_url text
);

-- constraints on merchants
-- merchants_category_id_fkey: FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
-- merchants_owner_user_id_fkey: FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT
-- merchants_pkey: PRIMARY KEY (id)
-- merchants_service_radius_km_check: CHECK ((service_radius_km = ANY (ARRAY[5, 10, 15, 20])))

-- indexes on merchants
CREATE INDEX merchants_category_id_idx ON public.merchants USING btree (category_id);
CREATE INDEX merchants_location_idx ON public.merchants USING gist (location);
CREATE INDEX merchants_owner_user_id_idx ON public.merchants USING btree (owner_user_id);
CREATE UNIQUE INDEX merchants_pkey ON public.merchants USING btree (id);
CREATE INDEX merchants_status_idx ON public.merchants USING btree (status);

-- RLS policies on merchants
-- POLICY merchants_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY merchants_admin_update (UPDATE)
--   USING: (current_user_role() = 'admin'::user_role)
--   WITH CHECK: (current_user_role() = 'admin'::user_role)
-- POLICY merchants_owner_read (SELECT)
--   USING: (owner_user_id = auth.uid())
-- POLICY merchants_owner_update (UPDATE)
--   USING: (owner_user_id = auth.uid())
--   WITH CHECK: (owner_user_id = auth.uid())
-- POLICY merchants_public_read (SELECT)
--   USING: (((status = 'active'::merchant_status) AND (is_subscription_active = true)) OR (owner_user_id = auth.uid()))


-- ============================================================
-- TABLE: public.notifications
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  channel USER-DEFINED NOT NULL DEFAULT 'in_app'::notification_channel,
  title text NOT NULL,
  body text NOT NULL,
  data jsonb,
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on notifications
-- notifications_pkey: PRIMARY KEY (id)
-- notifications_user_id_fkey: FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE

-- indexes on notifications
CREATE UNIQUE INDEX notifications_pkey ON public.notifications USING btree (id);
CREATE INDEX notifications_unread_idx ON public.notifications USING btree (user_id) WHERE (read_at IS NULL);
CREATE INDEX notifications_user_id_idx ON public.notifications USING btree (user_id);

-- RLS policies on notifications
-- POLICY notifications_select_own (SELECT)
--   USING: (auth.uid() = user_id)
-- POLICY notifications_update_own (UPDATE)
--   USING: (auth.uid() = user_id)


-- ============================================================
-- TABLE: public.order_change_requests
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.order_change_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::change_request_status,
  message text NOT NULL,
  proposed_items jsonb,
  customer_response text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on order_change_requests
-- order_change_requests_order_id_fkey: FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
-- order_change_requests_pkey: PRIMARY KEY (id)
-- order_change_requests_requested_by_fkey: FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT

-- indexes on order_change_requests
CREATE INDEX order_change_requests_order_id_idx ON public.order_change_requests USING btree (order_id);
CREATE UNIQUE INDEX order_change_requests_pkey ON public.order_change_requests USING btree (id);

-- RLS policies on order_change_requests
-- POLICY order_change_requests_insert (INSERT)
--   WITH CHECK: ((requested_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = order_change_requests.order_id) AND (m.owner_user_id = auth.uid())))))
-- POLICY order_change_requests_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_change_requests.order_id) AND ((o.customer_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid()))))))))
-- POLICY order_change_requests_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_change_requests.order_id) AND ((o.customer_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid()))))))))


-- ============================================================
-- TABLE: public.order_items
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  merchant_product_id uuid NOT NULL,
  product_name text NOT NULL,
  unit_price_sar numeric NOT NULL,
  quantity integer NOT NULL,
  line_total_sar numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  picked_qty integer NOT NULL DEFAULT 0,
  merchant_suggested boolean NOT NULL DEFAULT false
);

-- constraints on order_items
-- order_items_merchant_product_id_fkey: FOREIGN KEY (merchant_product_id) REFERENCES merchant_products(id) ON DELETE RESTRICT
-- order_items_order_id_fkey: FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
-- order_items_pkey: PRIMARY KEY (id)
-- order_items_quantity_check: CHECK ((quantity > 0))

-- indexes on order_items
CREATE INDEX order_items_order_id_idx ON public.order_items USING btree (order_id);
CREATE UNIQUE INDEX order_items_pkey ON public.order_items USING btree (id);

-- RLS policies on order_items
-- POLICY order_items_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY order_items_customer_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND (o.customer_id = auth.uid()))))
-- POLICY order_items_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM (orders o
     JOIN merchants m ON ((m.id = o.merchant_id)))
  WHERE ((o.id = order_items.order_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.order_messages
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.order_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  sender_user_id uuid NOT NULL,
  sender_role text NOT NULL,
  kind text NOT NULL,
  body text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on order_messages
-- order_messages_kind_check: CHECK ((kind = ANY (ARRAY['text'::text, 'qty_issue'::text, 'item_updated'::text, 'item_added'::text, 'item_removed'::text, 'substitution_proposed'::text, 'substitution_accepted'::text, 'substitution_rejected'::text, 'below_min_order'::text, 'min_order_met'::text])))
-- order_messages_order_id_fkey: FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
-- order_messages_pkey: PRIMARY KEY (id)
-- order_messages_sender_role_check: CHECK ((sender_role = ANY (ARRAY['customer'::text, 'merchant'::text])))
-- order_messages_sender_user_id_fkey: FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE RESTRICT

-- indexes on order_messages
CREATE INDEX order_messages_order_id_created_idx ON public.order_messages USING btree (order_id, created_at);
CREATE UNIQUE INDEX order_messages_pkey ON public.order_messages USING btree (id);

-- RLS policies on order_messages
-- POLICY order_messages_insert (INSERT)
--   WITH CHECK: ((sender_user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_messages.order_id) AND (((order_messages.sender_role = 'customer'::text) AND (o.customer_id = auth.uid())) OR ((order_messages.sender_role = 'merchant'::text) AND (EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid()))))))))))
-- POLICY order_messages_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_messages.order_id) AND ((o.customer_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid()))))))))


-- ============================================================
-- TABLE: public.order_status_history
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.order_status_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  status USER-DEFINED NOT NULL,
  changed_by uuid,
  note text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on order_status_history
-- order_status_history_changed_by_fkey: FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
-- order_status_history_order_id_fkey: FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
-- order_status_history_pkey: PRIMARY KEY (id)

-- indexes on order_status_history
CREATE INDEX order_status_history_order_id_idx ON public.order_status_history USING btree (order_id);
CREATE UNIQUE INDEX order_status_history_pkey ON public.order_status_history USING btree (id);

-- RLS policies on order_status_history
-- POLICY order_status_history_insert (INSERT)
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_status_history.order_id) AND ((EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid())))) OR (EXISTS ( SELECT 1
           FROM (deliveries del
             JOIN drivers d ON ((d.id = del.driver_id)))
          WHERE ((del.order_id = o.id) AND (d.user_id = auth.uid()))))))))
-- POLICY order_status_history_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_status_history.order_id) AND ((o.customer_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM merchants m
          WHERE ((m.id = o.merchant_id) AND (m.owner_user_id = auth.uid())))) OR (EXISTS ( SELECT 1
           FROM (deliveries del
             JOIN drivers d ON ((d.id = del.driver_id)))
          WHERE ((del.order_id = o.id) AND (d.user_id = auth.uid()))))))))


-- ============================================================
-- TABLE: public.orders
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_number text NOT NULL DEFAULT generate_order_number(),
  customer_id uuid NOT NULL,
  merchant_id uuid NOT NULL,
  delivery_address_id uuid,
  delivery_location USER-DEFINED,
  delivery_address_text text NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::order_status,
  payment_method USER-DEFINED NOT NULL DEFAULT 'cash_on_delivery'::payment_method,
  subtotal_sar numeric NOT NULL DEFAULT 0,
  delivery_fee_sar numeric NOT NULL DEFAULT 0,
  total_sar numeric NOT NULL DEFAULT 0,
  customer_note text,
  merchant_note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  driver_id uuid,
  idempotency_key text,
  checkout_fingerprint text,
  customer_action_required boolean NOT NULL DEFAULT false,
  below_min_order boolean NOT NULL DEFAULT false
);

-- constraints on orders
-- orders_customer_id_fkey: FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT
-- orders_delivery_address_id_fkey: FOREIGN KEY (delivery_address_id) REFERENCES customer_addresses(id) ON DELETE SET NULL
-- orders_driver_id_fkey: FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
-- orders_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE RESTRICT
-- orders_order_number_key: UNIQUE (order_number)
-- orders_pkey: PRIMARY KEY (id)

-- indexes on orders
CREATE INDEX orders_created_at_idx ON public.orders USING btree (created_at DESC);
CREATE INDEX orders_customer_id_idx ON public.orders USING btree (customer_id);
CREATE UNIQUE INDEX orders_customer_idempotency_uidx ON public.orders USING btree (customer_id, idempotency_key) WHERE (idempotency_key IS NOT NULL);
CREATE INDEX orders_driver_id_idx ON public.orders USING btree (driver_id);
CREATE INDEX orders_merchant_id_idx ON public.orders USING btree (merchant_id);
CREATE UNIQUE INDEX orders_order_number_key ON public.orders USING btree (order_number);
CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id);
CREATE INDEX orders_status_idx ON public.orders USING btree (status);

-- RLS policies on orders
-- POLICY orders_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY orders_customer_select (SELECT)
--   USING: (auth.uid() = customer_id)
-- POLICY orders_driver_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = orders.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY orders_driver_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = orders.driver_id) AND (d.user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM drivers d
  WHERE ((d.id = orders.driver_id) AND (d.user_id = auth.uid()))))
-- POLICY orders_merchant_driver_assign (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = orders.merchant_id) AND (m.owner_user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = orders.merchant_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY orders_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = orders.merchant_id) AND (m.owner_user_id = auth.uid()))))
-- POLICY orders_merchant_update (UPDATE)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = orders.merchant_id) AND (m.owner_user_id = auth.uid()))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = orders.merchant_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.product_master
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.product_master (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  category_id uuid,
  sku text,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  description_ar text,
  description_en text,
  image_url text,
  base_unit text DEFAULT 'piece'::text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  list_price_sar numeric NOT NULL DEFAULT 0,
  owner_merchant_id uuid,
  mean_price_sar numeric
);

-- constraints on product_master
-- product_master_category_id_fkey: FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
-- product_master_list_price_sar_check: CHECK ((list_price_sar >= (0)::numeric))
-- product_master_mean_price_sar_check: CHECK (((mean_price_sar IS NULL) OR (mean_price_sar >= (0)::numeric)))
-- product_master_owner_merchant_id_fkey: FOREIGN KEY (owner_merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- product_master_pkey: PRIMARY KEY (id)

-- indexes on product_master
CREATE INDEX product_master_category_id_idx ON public.product_master USING btree (category_id);
CREATE INDEX product_master_owner_merchant_id_idx ON public.product_master USING btree (owner_merchant_id);
CREATE UNIQUE INDEX product_master_pkey ON public.product_master USING btree (id);
CREATE UNIQUE INDEX product_master_sku_owner_key ON public.product_master USING btree (sku, owner_merchant_id) WHERE ((owner_merchant_id IS NOT NULL) AND (sku IS NOT NULL));
CREATE UNIQUE INDEX product_master_sku_platform_key ON public.product_master USING btree (sku) WHERE ((owner_merchant_id IS NULL) AND (sku IS NOT NULL));

-- RLS policies on product_master
-- POLICY product_master_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY product_master_merchant_write (ALL)
--   USING: (current_user_role() = ANY (ARRAY['merchant'::user_role, 'admin'::user_role]))
--   WITH CHECK: (current_user_role() = ANY (ARRAY['merchant'::user_role, 'admin'::user_role]))
-- POLICY product_master_public_read (SELECT)
--   USING: (is_active = true)


-- ============================================================
-- TABLE: public.product_master_images
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.product_master_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_master_id uuid NOT NULL,
  image_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on product_master_images
-- product_master_images_pkey: PRIMARY KEY (id)
-- product_master_images_product_master_id_fkey: FOREIGN KEY (product_master_id) REFERENCES product_master(id) ON DELETE CASCADE
-- product_master_images_url_unique: UNIQUE (product_master_id, image_url)

-- indexes on product_master_images
CREATE UNIQUE INDEX product_master_images_pkey ON public.product_master_images USING btree (id);
CREATE INDEX product_master_images_product_idx ON public.product_master_images USING btree (product_master_id, sort_order);
CREATE UNIQUE INDEX product_master_images_url_unique ON public.product_master_images USING btree (product_master_id, image_url);

-- RLS policies on product_master_images
-- POLICY product_master_images_public_read (SELECT)
--   USING: true
-- POLICY product_master_images_staff_write (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = ANY (ARRAY['merchant'::user_role, 'admin'::user_role])))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = ANY (ARRAY['merchant'::user_role, 'admin'::user_role])))))


-- ============================================================
-- TABLE: public.product_reviews
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.product_reviews (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_master_id uuid NOT NULL,
  merchant_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  customer_name text NOT NULL DEFAULT 'Customer'::text,
  rating integer NOT NULL,
  comment text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on product_reviews
-- product_reviews_comment_check: CHECK (((length(TRIM(BOTH FROM comment)) >= 3) AND (length(TRIM(BOTH FROM comment)) <= 1000)))
-- product_reviews_customer_id_fkey: FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
-- product_reviews_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- product_reviews_one_per_customer: UNIQUE (customer_id, product_master_id, merchant_id)
-- product_reviews_pkey: PRIMARY KEY (id)
-- product_reviews_product_master_id_fkey: FOREIGN KEY (product_master_id) REFERENCES product_master(id) ON DELETE CASCADE
-- product_reviews_rating_check: CHECK (((rating >= 1) AND (rating <= 5)))

-- indexes on product_reviews
CREATE UNIQUE INDEX product_reviews_one_per_customer ON public.product_reviews USING btree (customer_id, product_master_id, merchant_id);
CREATE UNIQUE INDEX product_reviews_pkey ON public.product_reviews USING btree (id);
CREATE INDEX product_reviews_product_idx ON public.product_reviews USING btree (product_master_id, merchant_id, created_at DESC);

-- RLS policies on product_reviews
-- POLICY product_reviews_customer_insert (INSERT)
--   WITH CHECK: ((auth.uid() = customer_id) AND (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'customer'::user_role)))))
-- POLICY product_reviews_customer_update (UPDATE)
--   USING: (auth.uid() = customer_id)
--   WITH CHECK: (auth.uid() = customer_id)
-- POLICY product_reviews_public_read (SELECT)
--   USING: true


-- ============================================================
-- TABLE: public.shop_types
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.shop_types (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on shop_types
-- shop_types_pkey: PRIMARY KEY (id)
-- shop_types_slug_key: UNIQUE (slug)

-- indexes on shop_types
CREATE UNIQUE INDEX shop_types_pkey ON public.shop_types USING btree (id);
CREATE UNIQUE INDEX shop_types_slug_key ON public.shop_types USING btree (slug);

-- RLS policies on shop_types
-- POLICY shop_types_admin_all (ALL)
--   USING: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
--   WITH CHECK: (EXISTS ( SELECT 1
   FROM users u
  WHERE ((u.id = auth.uid()) AND (u.role = 'admin'::user_role))))
-- POLICY shop_types_public_read (SELECT)
--   USING: (is_active = true)


-- ============================================================
-- TABLE: public.subscriptions
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.subscriptions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  plan USER-DEFINED NOT NULL DEFAULT 'monthly'::subscription_plan,
  status USER-DEFINED NOT NULL DEFAULT 'trial'::subscription_status,
  price_sar numeric NOT NULL DEFAULT 100,
  starts_at timestamp with time zone NOT NULL DEFAULT now(),
  ends_at timestamp with time zone,
  renewed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on subscriptions
-- subscriptions_merchant_id_fkey: FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
-- subscriptions_pkey: PRIMARY KEY (id)

-- indexes on subscriptions
CREATE INDEX subscriptions_merchant_id_idx ON public.subscriptions USING btree (merchant_id);
CREATE UNIQUE INDEX subscriptions_pkey ON public.subscriptions USING btree (id);

-- RLS policies on subscriptions
-- POLICY subscriptions_admin_insert (INSERT)
--   WITH CHECK: (current_user_role() = 'admin'::user_role)
-- POLICY subscriptions_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY subscriptions_admin_update (UPDATE)
--   USING: (current_user_role() = 'admin'::user_role)
--   WITH CHECK: (current_user_role() = 'admin'::user_role)
-- POLICY subscriptions_merchant_select (SELECT)
--   USING: (EXISTS ( SELECT 1
   FROM merchants m
  WHERE ((m.id = subscriptions.merchant_id) AND (m.owner_user_id = auth.uid()))))


-- ============================================================
-- TABLE: public.users
-- RLS enabled: True  forced: False
-- ============================================================
CREATE TABLE public.users (
  id uuid NOT NULL,
  role USER-DEFINED NOT NULL DEFAULT 'customer'::user_role,
  phone text,
  full_name text,
  email text,
  avatar_url text,
  locale text NOT NULL DEFAULT 'ar'::text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- constraints on users
-- users_id_fkey: FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
-- users_locale_check: CHECK ((locale = ANY (ARRAY['ar'::text, 'en'::text])))
-- users_pkey: PRIMARY KEY (id)

-- indexes on users
CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id);

-- RLS policies on users
-- POLICY users_admin_select (SELECT)
--   USING: (current_user_role() = 'admin'::user_role)
-- POLICY users_insert_own (INSERT)
--   WITH CHECK: ((auth.uid() = id) AND (role = 'customer'::user_role))
-- POLICY users_merchant_read_order_customers (SELECT)
--   USING: ((auth.uid() = id) OR merchant_can_read_customer(id))
-- POLICY users_select_own (SELECT)
--   USING: (auth.uid() = id)
-- POLICY users_update_own (UPDATE)
--   USING: (auth.uid() = id)
--   WITH CHECK: (auth.uid() = id)


-- ============================================================
-- FUNCTIONS
-- ============================================================
CREATE OR REPLACE FUNCTION public.checkout_request_fingerprint(p_merchant_id uuid, p_address_id uuid, p_items jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE(p_merchant_id::text, '') || '|' ||
    COALESCE(p_address_id::text, '') || '|' ||
    COALESCE((
      SELECT string_agg(line, ',' ORDER BY line)
      FROM (
        SELECT
          (elem->>'product_id')::uuid::text || ':' ||
          SUM((elem->>'quantity')::int)::text AS line
        FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) AS elem
        WHERE elem ? 'product_id'
          AND elem ? 'quantity'
          AND (elem->>'quantity') ~ '^[0-9]+$'
          AND (elem->>'quantity')::int > 0
        GROUP BY (elem->>'product_id')::uuid
      ) grouped
    ), '');
$function$
;

CREATE OR REPLACE FUNCTION public.create_merchant_store(p_business_name text, p_business_name_ar text, p_phone text, p_city text, p_address_line text, p_lat double precision, p_lng double precision, p_service_radius_km integer DEFAULT 10, p_delivery_fee_sar numeric DEFAULT 0, p_min_order_sar numeric DEFAULT 0, p_free_delivery_threshold_sar numeric DEFAULT 0, p_category_id uuid DEFAULT NULL::uuid, p_commercial_registration_number text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_user_id UUID;
  v_role public.user_role;
  v_merchant_id UUID;
  v_email TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT role, email INTO v_role, v_email
  FROM public.users
  WHERE id = v_user_id;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'user_not_found';
  END IF;

  IF v_role NOT IN ('customer', 'merchant') THEN
    RAISE EXCEPTION 'invalid_role';
  END IF;

  IF EXISTS (SELECT 1 FROM public.merchants WHERE owner_user_id = v_user_id) THEN
    RAISE EXCEPTION 'merchant_already_exists';
  END IF;

  IF p_business_name IS NULL OR length(trim(p_business_name)) < 2 THEN
    RAISE EXCEPTION 'invalid_business_name';
  END IF;

  IF p_phone IS NULL OR length(trim(p_phone)) < 8 THEN
    RAISE EXCEPTION 'invalid_phone';
  END IF;

  IF p_city IS NULL OR length(trim(p_city)) < 2 THEN
    RAISE EXCEPTION 'invalid_city';
  END IF;

  IF p_lat IS NULL OR p_lng IS NULL OR p_lat < -90 OR p_lat > 90 OR p_lng < -180 OR p_lng > 180 THEN
    RAISE EXCEPTION 'invalid_location';
  END IF;

  IF p_service_radius_km NOT IN (5, 10, 15, 20) THEN
    RAISE EXCEPTION 'invalid_radius';
  END IF;

  IF p_delivery_fee_sar < 0 OR p_min_order_sar < 0 OR p_free_delivery_threshold_sar < 0 THEN
    RAISE EXCEPTION 'invalid_delivery_settings';
  END IF;

  INSERT INTO public.merchants (
    owner_user_id,
    business_name,
    business_name_ar,
    phone,
    email,
    city,
    address_line,
    location,
    service_radius_km,
    delivery_fee_sar,
    min_order_sar,
    free_delivery_threshold_sar,
    category_id,
    commercial_registration_number,
    status,
    is_subscription_active
  ) VALUES (
    v_user_id,
    trim(p_business_name),
    NULLIF(trim(p_business_name_ar), ''),
    trim(p_phone),
    v_email,
    trim(p_city),
    NULLIF(trim(p_address_line), ''),
    public.make_geography_point(p_lat, p_lng),
    p_service_radius_km,
    p_delivery_fee_sar,
    p_min_order_sar,
    p_free_delivery_threshold_sar,
    p_category_id,
    NULLIF(trim(p_commercial_registration_number), ''),
    'pending',
    false
  )
  RETURNING id INTO v_merchant_id;

  INSERT INTO public.merchant_hours (merchant_id, day_of_week, opens_at, closes_at, is_closed)
  SELECT v_merchant_id, d, '08:00'::time, '23:00'::time, false
  FROM generate_series(0, 6) AS d
  ON CONFLICT (merchant_id, day_of_week) DO NOTHING;

  UPDATE public.users
  SET phone = COALESCE(NULLIF(trim(phone), ''), trim(p_phone))
  WHERE id = v_user_id;

  IF v_role = 'customer' THEN
    PERFORM set_config('app.allow_role_change', 'true', true);
    UPDATE public.users SET role = 'merchant' WHERE id = v_user_id;
    PERFORM set_config('app.allow_role_change', '', true);
  END IF;

  RETURN v_merchant_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.current_user_role()
 RETURNS user_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT role FROM public.users WHERE id = auth.uid();
$function$
;

CREATE OR REPLACE FUNCTION public.enforce_product_master_images_limit()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  current_count INT;
BEGIN
  SELECT COUNT(*) INTO current_count
  FROM public.product_master_images
  WHERE product_master_id = NEW.product_master_id;

  IF current_count >= 3 THEN
    RAISE EXCEPTION 'A product can have at most 3 images';
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generate_order_number()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN 'AJB-' || LPAD(nextval('public.order_number_seq')::TEXT, 6, '0');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_address_coordinates(p_address_id uuid)
 RETURNS TABLE(lat double precision, lng double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT ST_Y(ca.location::geometry) AS lat, ST_X(ca.location::geometry) AS lng FROM public.customer_addresses ca WHERE ca.id = p_address_id AND ca.user_id = auth.uid(); $function$
;

CREATE OR REPLACE FUNCTION public.get_merchant_coordinates(p_merchant_id uuid)
 RETURNS TABLE(lat double precision, lng double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT ST_Y(m.location::geometry) AS lat, ST_X(m.location::geometry) AS lng FROM public.merchants m WHERE m.id = p_merchant_id; $function$
;

CREATE OR REPLACE FUNCTION public.get_my_addresses()
 RETURNS TABLE(id uuid, label text, address_line text, city text, is_default boolean, lat double precision, lng double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT ca.id, ca.label, ca.address_line, ca.city, ca.is_default, ST_Y(ca.location::geometry) AS lat, ST_X(ca.location::geometry) AS lng FROM public.customer_addresses ca WHERE ca.user_id = auth.uid() ORDER BY ca.is_default DESC, ca.created_at DESC; $function$
;

CREATE OR REPLACE FUNCTION public.get_nearby_merchants(user_lat double precision, user_lng double precision, max_results integer DEFAULT 50)
 RETURNS TABLE(id uuid, business_name text, business_name_ar text, city text, category_slug text, category_slugs text[], category_name_ar text, category_name_en text, shop_type_slugs text[], service_radius_km integer, delivery_fee_sar numeric, min_order_sar numeric, free_delivery_threshold_sar numeric, rating numeric, avg_delivery_minutes integer, distance_km double precision, logo_url text, is_open boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  SELECT
    m.id,
    m.business_name,
    m.business_name_ar,
    m.city,
    c.slug AS category_slug,
    COALESCE(
      (
        SELECT array_agg(DISTINCT cat.slug ORDER BY cat.slug)
        FROM public.merchant_categories mc
        JOIN public.categories cat ON cat.id = mc.category_id
        WHERE mc.merchant_id = m.id
      ),
      CASE WHEN c.slug IS NOT NULL THEN ARRAY[c.slug] ELSE ARRAY[]::TEXT[] END
    ) AS category_slugs,
    c.name_ar AS category_name_ar,
    c.name_en AS category_name_en,
    COALESCE(
      (
        SELECT array_agg(DISTINCT st.slug ORDER BY st.slug)
        FROM public.merchant_shop_types mst
        JOIN public.shop_types st ON st.id = mst.shop_type_id
        WHERE mst.merchant_id = m.id AND st.is_active = true
      ),
      ARRAY[]::TEXT[]
    ) AS shop_type_slugs,
    m.service_radius_km,
    m.delivery_fee_sar,
    m.min_order_sar,
    m.free_delivery_threshold_sar,
    m.rating,
    m.avg_delivery_minutes,
    ST_Distance(m.location, public.make_geography_point(user_lat, user_lng)) / 1000.0 AS distance_km,
    m.logo_url,
    public.is_merchant_open(m.id) AS is_open
  FROM public.merchants m
  LEFT JOIN public.categories c ON c.id = m.category_id
  WHERE m.status = 'active'
    AND m.is_subscription_active = true
    AND ST_DWithin(
      m.location,
      public.make_geography_point(user_lat, user_lng),
      m.service_radius_km * 1000
    )
  ORDER BY
    public.is_merchant_open(m.id) DESC,
    m.avg_delivery_minutes ASC,
    distance_km ASC,
    m.rating DESC,
    m.delivery_fee_sar ASC
  LIMIT max_results;
$function$
;

CREATE OR REPLACE FUNCTION public.get_order_delivery_coordinates(p_order_id uuid)
 RETURNS TABLE(lat double precision, lng double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(
      ST_Y(o.delivery_location::geometry),
      ST_Y(ca.location::geometry)
    ) AS lat,
    COALESCE(
      ST_X(o.delivery_location::geometry),
      ST_X(ca.location::geometry)
    ) AS lng
  FROM public.orders o
  LEFT JOIN public.customer_addresses ca ON ca.id = o.delivery_address_id
  WHERE o.id = p_order_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guard_merchant_owner_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.guard_users_role_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('app.allow_role_change', true) = 'true' THEN
      RETURN NEW;
    END IF;

    IF public.current_user_role() = 'admin' THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'cannot_change_role';
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.users (id, phone, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.phone), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'phone'), '')
    ),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.insert_customer_address(p_label text, p_address_line text, p_city text, p_lat double precision, p_lng double precision, p_is_default boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ DECLARE v_id UUID; v_user_id UUID := auth.uid(); BEGIN IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF; IF p_is_default THEN UPDATE public.customer_addresses SET is_default = false WHERE user_id = v_user_id; END IF; INSERT INTO public.customer_addresses (user_id, label, address_line, city, location, is_default) VALUES (v_user_id, p_label, p_address_line, p_city, public.make_geography_point(p_lat, p_lng), COALESCE(p_is_default, false)) RETURNING id INTO v_id; IF NOT EXISTS (SELECT 1 FROM public.customer_addresses WHERE user_id = v_user_id AND is_default = true) THEN UPDATE public.customer_addresses SET is_default = true WHERE id = v_id; END IF; RETURN v_id; END; $function$
;

CREATE OR REPLACE FUNCTION public.insert_notification(p_user_id uuid, p_title text, p_body text, p_data jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id UUID;
BEGIN
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role'
     AND pg_trigger_depth() = 0 THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  INSERT INTO public.notifications (user_id, channel, title, body, data)
  VALUES (p_user_id, 'in_app', p_title, p_body, p_data)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.is_merchant_open(p_merchant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM public.merchant_hours mh WHERE mh.merchant_id = p_merchant_id) THEN true ELSE EXISTS (SELECT 1 FROM public.merchant_hours mh WHERE mh.merchant_id = p_merchant_id AND mh.day_of_week = EXTRACT(DOW FROM (NOW() AT TIME ZONE 'Asia/Riyadh'))::int AND mh.is_closed = false AND (NOW() AT TIME ZONE 'Asia/Riyadh')::time >= mh.opens_at AND (NOW() AT TIME ZONE 'Asia/Riyadh')::time <= mh.closes_at) END; $function$
;

CREATE OR REPLACE FUNCTION public.is_within_merchant_radius(p_merchant_id uuid, p_lat double precision, p_lng double precision)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT EXISTS (SELECT 1 FROM public.merchants m WHERE m.id = p_merchant_id AND m.status = 'active' AND ST_DWithin(m.location, public.make_geography_point(p_lat, p_lng), m.service_radius_km * 1000)); $function$
;

CREATE OR REPLACE FUNCTION public.make_geography_point(lat double precision, lng double precision)
 RETURNS geography
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions'
AS $function$ SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography; $function$
;

CREATE OR REPLACE FUNCTION public.merchant_can_read_customer(p_customer_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.merchants m ON m.id = o.merchant_id
    WHERE o.customer_id = p_customer_id
      AND m.owner_user_id = auth.uid()
  );
$function$
;

CREATE OR REPLACE FUNCTION public.notify_merchant_on_order_placed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.order_checkout_fingerprint(p_order_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT public.checkout_request_fingerprint(
    o.merchant_id,
    o.delivery_address_id,
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'product_id', oi.merchant_product_id,
          'quantity', oi.quantity
        )
      )
      FROM public.order_items oi
      WHERE oi.order_id = o.id
    ), '[]'::jsonb)
  )
  FROM public.orders o
  WHERE o.id = p_order_id;
$function$
;

CREATE OR REPLACE FUNCTION public.place_customer_order(p_merchant_id uuid, p_address_id uuid, p_items jsonb, p_customer_note text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS TABLE(order_id uuid, order_number text, is_new boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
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
      mp.discount_percent
    INTO v_product
    FROM public.merchant_products mp
    WHERE mp.id = v_item.product_id
      AND mp.merchant_id = p_merchant_id;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'product_unavailable';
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
$function$
;

CREATE OR REPLACE FUNCTION public.recalculate_order_totals(p_order_id uuid)
 RETURNS TABLE(subtotal_sar numeric, total_sar numeric, below_min_order boolean, min_order_sar numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.refresh_product_master_mean_price(p_master_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_master_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.product_master pm
  SET mean_price_sar = sub.mean_price
  FROM (
    SELECT
      ROUND(AVG(mp.price_sar)::numeric, 2) AS mean_price
    FROM public.merchant_products mp
    WHERE mp.product_master_id = p_master_id
  ) AS sub
  WHERE pm.id = p_master_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.resolve_login_email_by_phone(p_phone text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_digits TEXT;
  v_local TEXT;
  v_variants TEXT[];
  v_synthetics TEXT[];
  v_email TEXT;
BEGIN
  IF p_phone IS NULL OR length(trim(p_phone)) = 0 THEN
    RETURN NULL;
  END IF;

  v_digits := regexp_replace(p_phone, '\D', '', 'g');
  IF length(v_digits) < 9 THEN
    RETURN NULL;
  END IF;

  IF v_digits LIKE '966%' AND length(v_digits) >= 12 THEN
    v_local := substring(v_digits from 4);
  ELSIF v_digits LIKE '05%' AND length(v_digits) >= 10 THEN
    v_local := substring(v_digits from 2);
  ELSIF v_digits LIKE '5%' AND length(v_digits) = 9 THEN
    v_local := v_digits;
    v_digits := '966' || v_digits;
  ELSE
    v_local := v_digits;
  END IF;

  v_variants := ARRAY[
    trim(p_phone),
    '+' || v_digits,
    v_digits,
    v_local,
    '0' || v_local
  ];
  v_synthetics := ARRAY[
    v_digits || '@phone.ajeeb.app',
    v_local || '@phone.ajeeb.app',
    '0' || v_local || '@phone.ajeeb.app'
  ];

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.users u
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE u.phone = ANY (v_variants)
     OR u.email = ANY (v_synthetics)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.merchants m
  JOIN public.users u ON u.id = m.owner_user_id
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE m.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT COALESCE(NULLIF(trim(au.email), ''), NULLIF(trim(u.email), ''))
  INTO v_email
  FROM public.drivers d
  JOIN public.users u ON u.id = d.user_id
  LEFT JOIN auth.users au ON au.id = u.id
  WHERE d.phone = ANY (v_variants)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  SELECT au.email INTO v_email
  FROM auth.users au
  WHERE au.raw_user_meta_data->>'phone' = ANY (v_variants)
     OR au.email = ANY (v_synthetics)
  LIMIT 1;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    RETURN trim(v_email);
  END IF;

  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_default_address(p_address_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ DECLARE v_user_id UUID := auth.uid(); BEGIN IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF; UPDATE public.customer_addresses SET is_default = false WHERE user_id = v_user_id; UPDATE public.customer_addresses SET is_default = true WHERE id = p_address_id AND user_id = v_user_id; END; $function$
;

CREATE OR REPLACE FUNCTION public.set_order_delivery_location(p_order_id uuid, p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  RAISE EXCEPTION 'not_authorized';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.transfer_delivery_atomic(p_order_id uuid, p_new_driver_id uuid, p_expected_delivery_id uuid, p_expected_current_driver_id uuid, p_history_note text DEFAULT NULL::text)
 RETURNS TABLE(delivery_id uuid, order_id uuid, previous_driver_id uuid, new_driver_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.trg_merchant_products_mean_price()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_product_master_mean_price(OLD.product_master_id);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.product_master_id IS DISTINCT FROM NEW.product_master_id THEN
      PERFORM public.refresh_product_master_mean_price(OLD.product_master_id);
    END IF;
    IF (
      OLD.product_master_id IS DISTINCT FROM NEW.product_master_id
      OR OLD.price_sar IS DISTINCT FROM NEW.price_sar
    ) THEN
      PERFORM public.refresh_product_master_mean_price(NEW.product_master_id);
    END IF;
    RETURN NEW;
  END IF;

  -- INSERT
  PERFORM public.refresh_product_master_mean_price(NEW.product_master_id);
  RETURN NEW;
END;
$function$
;
