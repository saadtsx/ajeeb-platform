-- Ajeeb catalog seed (run AFTER migrations 00001 + 00002 + 00003)
-- Run AFTER demo auth users exist (see README: scripts/seed-demo-users.mjs or manual Auth signup)
--
-- Demo credentials (create in Supabase Auth first):
--   customer@ajeeb.test / Customer@123
--   merchant1@ajeeb.test / Merchant@123  (Al Olaya Baqala)
--   merchant2@ajeeb.test / Merchant@123  (North Riyadh Grocery)
--   merchant3@ajeeb.test / Merchant@123  (Far East — outside demo radius)
--
-- Fixed UUIDs when using scripts/seed-demo-users.mjs:
--   a0000000-0000-4000-8000-000000000001 customer
--   a0000000-0000-4000-8000-000000000002 merchant1
--   a0000000-0000-4000-8000-000000000003 merchant2
--   a0000000-0000-4000-8000-000000000004 merchant3

INSERT INTO public.categories (slug, name_ar, name_en, sort_order) VALUES
  ('grocery', 'بقالة', 'Grocery / Super market', 1),
  ('pharmacy', 'صيدلية', 'Pharmacy', 2),
  ('bakery', 'مخبز', 'Bakery', 3),
  ('meat', 'ملحمة', 'Meat Shop', 4),
  ('nuts-seeds', 'مكسرات وحبوب', 'Nuts & Seeds', 5)
ON CONFLICT (slug) DO NOTHING;

-- Promote merchant demo accounts (public.users rows created by Auth trigger or syncUserProfile)
UPDATE public.users SET role = 'merchant', full_name = 'Merchant One'
  WHERE email = 'merchant1@ajeeb.test';
UPDATE public.users SET role = 'merchant', full_name = 'Merchant Two'
  WHERE email = 'merchant2@ajeeb.test';
UPDATE public.users SET role = 'merchant', full_name = 'Merchant Three'
  WHERE email = 'merchant3@ajeeb.test';
UPDATE public.users SET role = 'customer', full_name = 'Demo Customer'
  WHERE email = 'customer@ajeeb.test';

-- Merchants (owner linked by email — works with fixed UUIDs or manual Auth signup + link script)
WITH grocery_cat AS (
  SELECT id FROM public.categories WHERE slug = 'grocery' LIMIT 1
)
INSERT INTO public.merchants (
  id, owner_user_id, business_name, business_name_ar, phone, email, city, address_line,
  location, service_radius_km, delivery_fee_sar, min_order_sar, free_delivery_threshold_sar,
  rating, avg_delivery_minutes, status, is_subscription_active, category_id
)
SELECT
  'b0000000-0000-4000-8000-000000000001',
  u.id,
  'Al Olaya Super Market', 'بقالة العليا',
  '+918237307229', 'merchant1@ajeeb.test', 'Riyadh', 'Al Olaya St',
  public.make_geography_point(24.7150, 46.6780),
  10, 12.00, 25.00, 80.00, 4.70, 35, 'active', true,
  (SELECT id FROM grocery_cat)
FROM public.users u WHERE u.email = 'merchant1@ajeeb.test'
ON CONFLICT (id) DO UPDATE SET
  owner_user_id = EXCLUDED.owner_user_id,
  business_name = EXCLUDED.business_name,
  phone = EXCLUDED.phone,
  status = EXCLUDED.status,
  is_subscription_active = EXCLUDED.is_subscription_active;

WITH grocery_cat AS (
  SELECT id FROM public.categories WHERE slug = 'grocery' LIMIT 1
)
INSERT INTO public.merchants (
  id, owner_user_id, business_name, business_name_ar, phone, email, city, address_line,
  location, service_radius_km, delivery_fee_sar, min_order_sar, free_delivery_threshold_sar,
  rating, avg_delivery_minutes, status, is_subscription_active, category_id
)
SELECT
  'b0000000-0000-4000-8000-000000000002',
  u.id,
  'North Riyadh Grocery', 'سوبرماركت شمال الرياض',
  '+966500000002', 'merchant2@ajeeb.test', 'Riyadh', 'King Fahd Rd',
  public.make_geography_point(24.7600, 46.7200),
  10, 15.00, 30.00, 100.00, 4.50, 50, 'active', true,
  (SELECT id FROM grocery_cat)
FROM public.users u WHERE u.email = 'merchant2@ajeeb.test'
ON CONFLICT (id) DO UPDATE SET
  owner_user_id = EXCLUDED.owner_user_id,
  business_name = EXCLUDED.business_name,
  status = EXCLUDED.status,
  is_subscription_active = EXCLUDED.is_subscription_active;

WITH grocery_cat AS (
  SELECT id FROM public.categories WHERE slug = 'grocery' LIMIT 1
)
INSERT INTO public.merchants (
  id, owner_user_id, business_name, business_name_ar, phone, email, city, address_line,
  location, service_radius_km, delivery_fee_sar, min_order_sar, free_delivery_threshold_sar,
  rating, avg_delivery_minutes, status, is_subscription_active, category_id
)
SELECT
  'b0000000-0000-4000-8000-000000000003',
  u.id,
  'Far East Market', 'سوق الشرق البعيد',
  '+966500000003', 'merchant3@ajeeb.test', 'Riyadh', 'Remote Area',
  public.make_geography_point(25.0000, 47.0000),
  5, 20.00, 40.00, 0, 3.80, 90, 'active', true,
  (SELECT id FROM grocery_cat)
FROM public.users u WHERE u.email = 'merchant3@ajeeb.test'
ON CONFLICT (id) DO UPDATE SET
  owner_user_id = EXCLUDED.owner_user_id,
  business_name = EXCLUDED.business_name,
  status = EXCLUDED.status,
  is_subscription_active = EXCLUDED.is_subscription_active;

-- Open hours: 08:00–23:00 all week
INSERT INTO public.merchant_hours (merchant_id, day_of_week, opens_at, closes_at, is_closed)
SELECT m.id, d.dow, '08:00', '23:00', false
FROM public.merchants m
CROSS JOIN (SELECT generate_series(0, 6) AS dow) d
WHERE m.id IN (
  'b0000000-0000-4000-8000-000000000001',
  'b0000000-0000-4000-8000-000000000002',
  'b0000000-0000-4000-8000-000000000003'
)
ON CONFLICT (merchant_id, day_of_week) DO NOTHING;

INSERT INTO public.subscriptions (merchant_id, plan, status, price_sar)
SELECT m.id, 'monthly', 'active', 100
FROM public.merchants m
WHERE m.id IN (
  'b0000000-0000-4000-8000-000000000001',
  'b0000000-0000-4000-8000-000000000002',
  'b0000000-0000-4000-8000-000000000003'
)
AND NOT EXISTS (
  SELECT 1 FROM public.subscriptions s WHERE s.merchant_id = m.id
);

WITH grocery_cat AS (SELECT id FROM public.categories WHERE slug = 'grocery' LIMIT 1)
INSERT INTO public.product_master (id, category_id, sku, name_ar, name_en, base_unit, is_active) VALUES
  ('c0000000-0000-4000-8000-000000000001', (SELECT id FROM grocery_cat), 'RICE5', 'أرز 5 كجم', 'Rice 5kg', 'bag', true),
  ('c0000000-0000-4000-8000-000000000002', (SELECT id FROM grocery_cat), 'MILK1', 'حليب 1 لتر', 'Milk 1L', 'bottle', true),
  ('c0000000-0000-4000-8000-000000000003', (SELECT id FROM grocery_cat), 'BREAD', 'خبز', 'Brown Bread', 'loaf', true),
  ('c0000000-0000-4000-8000-000000000004', (SELECT id FROM grocery_cat), 'EGGS12', 'بيض 12', 'Eggs 12', 'carton', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.merchant_products (
  id, merchant_id, product_master_id, source, name_ar, name_en, price_sar, stock_qty, is_available, unit
) VALUES
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'master', 'أرز 5 كجم', 'Rice 5kg', 38.00, 50, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'master', 'حليب 1 لتر', 'Milk 1L', 8.50, 80, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 'master', 'خبز', 'Brown Bread', 4.00, 40, true, 'loaf'),
  ('d0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000004', 'master', 'بيض 12', 'Eggs 12', 22.00, 30, true, 'carton'),
  ('d0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'master', 'أرز 5 كجم', 'Rice 5kg', 36.00, 25, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'master', 'حليب 1 لتر', 'Milk 1L', 9.00, 0, false, 'bottle')
ON CONFLICT (id) DO NOTHING;

-- Demo customer addresses in Riyadh (tagged for family delivery)
INSERT INTO public.customer_addresses (id, user_id, label, address_line, city, location, is_default)
SELECT v.id, u.id, v.label, v.address_line, v.city, public.make_geography_point(v.lat, v.lng), v.is_default
FROM public.users u
CROSS JOIN (
  VALUES
    ('e0000000-0000-4000-8000-000000000001'::uuid, 'Home',    'Al Olaya, Riyadh',   'Riyadh', 24.7136, 46.6753, true),
    ('e0000000-0000-4000-8000-000000000002'::uuid, 'Mom',     'Al Malaz, Riyadh',   'Riyadh', 24.6877, 46.7219, false),
    ('e0000000-0000-4000-8000-000000000003'::uuid, 'Dad',     'Al Nakheel, Riyadh', 'Riyadh', 24.7676, 46.6196, false),
    ('e0000000-0000-4000-8000-000000000004'::uuid, 'Brother', 'Al Yasmin, Riyadh',  'Riyadh', 24.8198, 46.6470, false),
    ('e0000000-0000-4000-8000-000000000005'::uuid, 'Sister',  'Al Sahafa, Riyadh',  'Riyadh', 24.7912, 46.6380, false),
    ('e0000000-0000-4000-8000-000000000006'::uuid, 'Aunty',   'Al Rabwah, Riyadh',  'Riyadh', 24.7093, 46.7717, false)
) AS v(id, label, address_line, city, lat, lng, is_default)
WHERE u.email = 'customer@ajeeb.test'
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  address_line = EXCLUDED.address_line,
  city = EXCLUDED.city,
  location = EXCLUDED.location,
  is_default = EXCLUDED.is_default;

-- Demo driver linked to Al Olaya Baqala
UPDATE public.users SET role = 'driver', full_name = 'Demo Driver'
  WHERE email = 'driver1@ajeeb.test';

INSERT INTO public.drivers (id, user_id, merchant_id, full_name, phone, status, is_available)
SELECT
  'f0000000-0000-4000-8000-000000000001',
  u.id,
  'b0000000-0000-4000-8000-000000000001',
  'Demo Driver',
  '+966500000010',
  'active',
  true
FROM public.users u
WHERE u.email = 'driver1@ajeeb.test'
ON CONFLICT (id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  merchant_id = EXCLUDED.merchant_id,
  status = 'active',
  is_available = true;
