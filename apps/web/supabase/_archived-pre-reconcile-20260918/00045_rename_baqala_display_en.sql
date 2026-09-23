-- English UI copy: replace "baqala" with "super market" in seeded display names.
UPDATE public.categories
SET name_en = 'Grocery / Super market'
WHERE slug = 'grocery' AND name_en = 'Grocery / Baqala';

UPDATE public.merchants
SET business_name = 'Al Olaya Super Market'
WHERE business_name = 'Al Olaya Baqala';
