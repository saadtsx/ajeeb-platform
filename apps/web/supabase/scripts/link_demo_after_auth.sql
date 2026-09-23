-- Run after creating demo users manually in Supabase Auth dashboard
-- (when UUIDs differ from scripts/seed-demo-users.mjs fixed IDs)
--
-- Links merchant stores to auth accounts by email and sets roles.

UPDATE public.users SET role = 'merchant', full_name = 'Merchant One'
  WHERE email = 'merchant1@ajeeb.test';
UPDATE public.users SET role = 'merchant', full_name = 'Merchant Two'
  WHERE email = 'merchant2@ajeeb.test';
UPDATE public.users SET role = 'merchant', full_name = 'Merchant Three'
  WHERE email = 'merchant3@ajeeb.test';
UPDATE public.users SET role = 'customer', full_name = 'Demo Customer'
  WHERE email = 'customer@ajeeb.test';

UPDATE public.merchants m
SET owner_user_id = u.id
FROM public.users u
WHERE u.email = 'merchant1@ajeeb.test'
  AND m.id = 'b0000000-0000-4000-8000-000000000001';

UPDATE public.merchants m
SET owner_user_id = u.id
FROM public.users u
WHERE u.email = 'merchant2@ajeeb.test'
  AND m.id = 'b0000000-0000-4000-8000-000000000002';

UPDATE public.merchants m
SET owner_user_id = u.id
FROM public.users u
WHERE u.email = 'merchant3@ajeeb.test'
  AND m.id = 'b0000000-0000-4000-8000-000000000003';

-- Re-link demo customer address if customer UUID changed
UPDATE public.customer_addresses ca
SET user_id = u.id
FROM public.users u
WHERE u.email = 'customer@ajeeb.test'
  AND ca.id = 'e0000000-0000-4000-8000-000000000001';
