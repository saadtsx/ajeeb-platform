-- Richer storefront demo catalog (run after seed.sql on remote/local Supabase)
-- Does NOT change schema. Adds categories + product_master + merchant_products.
-- Preserves existing E2E product IDs (d0000000-...000001 through 000006).

INSERT INTO public.categories (slug, name_ar, name_en, sort_order) VALUES
  ('dairy', 'ألبان وبيض', 'Dairy & Eggs', 6),
  ('beverages', 'مشروبات', 'Drinks', 7),
  ('pantry', 'مؤن ومطبخ', 'Pantry', 8),
  ('snacks', 'سناكات', 'Snacks', 9),
  ('frozen', 'مجمدات', 'Frozen', 10),
  ('personal-care', 'عناية شخصية', 'Personal Care', 11)
ON CONFLICT (slug) DO NOTHING;

WITH cats AS (
  SELECT slug, id FROM public.categories
)
INSERT INTO public.product_master (id, category_id, sku, name_ar, name_en, base_unit, is_active) VALUES
  ('c0000000-0000-4000-8000-000000000010', (SELECT id FROM cats WHERE slug = 'dairy'), 'YOG1', 'زبادي', 'Yogurt 1kg', 'tub', true),
  ('c0000000-0000-4000-8000-000000000011', (SELECT id FROM cats WHERE slug = 'dairy'), 'CHEESE', 'جبن شيدر', 'Cheddar Cheese', 'pack', true),
  ('c0000000-0000-4000-8000-000000000012', (SELECT id FROM cats WHERE slug = 'bakery'), 'CROIS', 'كرواسون', 'Croissant 4pc', 'pack', true),
  ('c0000000-0000-4000-8000-000000000013', (SELECT id FROM cats WHERE slug = 'meat'), 'CHKN1', 'دجاج طازج', 'Fresh Chicken 1kg', 'kg', true),
  ('c0000000-0000-4000-8000-000000000014', (SELECT id FROM cats WHERE slug = 'beverages'), 'JUICE1', 'عصير برتقال', 'Orange Juice 1L', 'bottle', true),
  ('c0000000-0000-4000-8000-000000000015', (SELECT id FROM cats WHERE slug = 'beverages'), 'WATER6', 'ماء 6 عبوات', 'Water 6-pack', 'pack', true),
  ('c0000000-0000-4000-8000-000000000016', (SELECT id FROM cats WHERE slug = 'pantry'), 'OIL1', 'زيت زيتون', 'Olive Oil 1L', 'bottle', true),
  ('c0000000-0000-4000-8000-000000000017', (SELECT id FROM cats WHERE slug = 'pantry'), 'SUGAR1', 'سكر 2 كجم', 'Sugar 2kg', 'bag', true),
  ('c0000000-0000-4000-8000-000000000018', (SELECT id FROM cats WHERE slug = 'snacks'), 'CHIPS1', 'شيبس بطاطس', 'Potato Chips', 'bag', true),
  ('c0000000-0000-4000-8000-000000000019', (SELECT id FROM cats WHERE slug = 'snacks'), 'CHOCO1', 'شوكولاتة', 'Milk Chocolate Bar', 'bar', true),
  ('c0000000-0000-4000-8000-000000000020', (SELECT id FROM cats WHERE slug = 'nuts-seeds'), 'DATES1', 'تمر سكري', 'Sukkari Dates 1kg', 'box', true),
  ('c0000000-0000-4000-8000-000000000021', (SELECT id FROM cats WHERE slug = 'pantry'), 'PASTA1', 'معكرونة', 'Pasta 500g', 'pack', true),
  ('c0000000-0000-4000-8000-000000000022', (SELECT id FROM cats WHERE slug = 'pantry'), 'SPICE1', 'بهارات مشكلة', 'Mixed Spices', 'jar', true),
  ('c0000000-0000-4000-8000-000000000023', (SELECT id FROM cats WHERE slug = 'frozen'), 'ICE1', 'آيس كريم فانيلا', 'Vanilla Ice Cream', 'tub', true),
  ('c0000000-0000-4000-8000-000000000024', (SELECT id FROM cats WHERE slug = 'personal-care'), 'SOAP1', 'صابون سائل', 'Liquid Soap', 'bottle', true),
  ('c0000000-0000-4000-8000-000000000025', (SELECT id FROM cats WHERE slug = 'grocery'), 'TOMATO1', 'طماطم طازجة', 'Fresh Tomatoes 1kg', 'kg', true)
ON CONFLICT (id) DO NOTHING;

-- Merchant 1: Al Olaya Baqala — full aisle mix
INSERT INTO public.merchant_products (
  id, merchant_id, product_master_id, source, name_ar, name_en, price_sar, discount_percent, stock_qty, is_available, unit
) VALUES
  ('d0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000010', 'master', 'زبادي', 'Yogurt 1kg', 12.00, 0, 40, true, 'tub'),
  ('d0000000-0000-4000-8000-000000000102', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000011', 'master', 'جبن شيدر', 'Cheddar Cheese', 18.50, 10, 25, true, 'pack'),
  ('d0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000012', 'master', 'كرواسون', 'Croissant 4pc', 14.00, 0, 20, true, 'pack'),
  ('d0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000013', 'master', 'دجاج طازج', 'Fresh Chicken 1kg', 28.00, 0, 15, true, 'kg'),
  ('d0000000-0000-4000-8000-000000000105', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000014', 'master', 'عصير برتقال', 'Orange Juice 1L', 11.00, 0, 35, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000106', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000015', 'master', 'ماء 6 عبوات', 'Water 6-pack', 9.50, 0, 60, true, 'pack'),
  ('d0000000-0000-4000-8000-000000000107', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000016', 'master', 'زيت زيتون', 'Olive Oil 1L', 32.00, 0, 18, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000108', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000018', 'master', 'شيبس بطاطس', 'Potato Chips', 6.50, 15, 50, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000109', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000019', 'master', 'شوكولاتة', 'Milk Chocolate Bar', 5.00, 0, 45, true, 'bar'),
  ('d0000000-0000-4000-8000-000000000110', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000020', 'master', 'تمر سكري', 'Sukkari Dates 1kg', 35.00, 0, 22, true, 'box'),
  ('d0000000-0000-4000-8000-000000000111', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 'master', 'معكرونة', 'Pasta 500g', 7.00, 0, 40, true, 'pack'),
  ('d0000000-0000-4000-8000-000000000112', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000022', 'master', 'بهارات مشكلة', 'Mixed Spices', 9.00, 0, 30, true, 'jar'),
  ('d0000000-0000-4000-8000-000000000113', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000025', 'master', 'طماطم طازجة', 'Fresh Tomatoes 1kg', 8.00, 0, 25, true, 'kg')
ON CONFLICT (id) DO NOTHING;

-- Merchant 2: North Riyadh Grocery
INSERT INTO public.merchant_products (
  id, merchant_id, product_master_id, source, name_ar, name_en, price_sar, discount_percent, stock_qty, is_available, unit
) VALUES
  ('d0000000-0000-4000-8000-000000000201', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'master', 'حليب 1 لتر', 'Milk 1L', 9.00, 0, 50, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000202', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000010', 'master', 'زبادي', 'Yogurt 1kg', 13.00, 0, 30, true, 'tub'),
  ('d0000000-0000-4000-8000-000000000203', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 'master', 'خبز', 'Brown Bread', 4.50, 0, 35, true, 'loaf'),
  ('d0000000-0000-4000-8000-000000000204', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000017', 'master', 'سكر 2 كجم', 'Sugar 2kg', 10.00, 5, 28, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000205', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000015', 'master', 'ماء 6 عبوات', 'Water 6-pack', 10.00, 0, 40, true, 'pack'),
  ('d0000000-0000-4000-8000-000000000206', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000018', 'master', 'شيبس بطاطس', 'Potato Chips', 7.00, 0, 35, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000207', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000023', 'master', 'آيس كريم فانيلا', 'Vanilla Ice Cream', 22.00, 0, 12, true, 'tub'),
  ('d0000000-0000-4000-8000-000000000208', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000024', 'master', 'صابون سائل', 'Liquid Soap', 15.00, 0, 20, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000209', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000016', 'master', 'زيت زيتون', 'Olive Oil 1L', 34.00, 0, 10, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000210', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000021', 'master', 'معكرونة', 'Pasta 500g', 7.50, 0, 25, true, 'pack')
ON CONFLICT (id) DO NOTHING;

-- Merchant 3: Far East Market (browse-only, outside radius)
INSERT INTO public.merchant_products (
  id, merchant_id, product_master_id, source, name_ar, name_en, price_sar, discount_percent, stock_qty, is_available, unit
) VALUES
  ('d0000000-0000-4000-8000-000000000301', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'master', 'أرز 5 كجم', 'Rice 5kg', 40.00, 0, 20, true, 'bag'),
  ('d0000000-0000-4000-8000-000000000302', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000014', 'master', 'عصير برتقال', 'Orange Juice 1L', 12.00, 0, 15, true, 'bottle'),
  ('d0000000-0000-4000-8000-000000000303', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000019', 'master', 'شوكولاتة', 'Milk Chocolate Bar', 5.50, 10, 30, true, 'bar'),
  ('d0000000-0000-4000-8000-000000000304', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000020', 'master', 'تمر سكري', 'Sukkari Dates 1kg', 38.00, 0, 18, true, 'box'),
  ('d0000000-0000-4000-8000-000000000305', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000013', 'master', 'دجاج طازج', 'Fresh Chicken 1kg', 30.00, 0, 10, true, 'kg'),
  ('d0000000-0000-4000-8000-000000000306', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000025', 'master', 'طماطم طازجة', 'Fresh Tomatoes 1kg', 9.00, 0, 20, true, 'kg'),
  ('d0000000-0000-4000-8000-000000000307', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000022', 'master', 'بهارات مشكلة', 'Mixed Spices', 10.00, 0, 15, true, 'jar'),
  ('d0000000-0000-4000-8000-000000000308', 'b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000024', 'master', 'صابون سائل', 'Liquid Soap', 16.00, 0, 12, true, 'bottle')
ON CONFLICT (id) DO NOTHING;
