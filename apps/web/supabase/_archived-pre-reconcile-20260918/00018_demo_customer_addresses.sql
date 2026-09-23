-- Demo customer family-tagged addresses in Riyadh (for customer@ajeeb.test)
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
