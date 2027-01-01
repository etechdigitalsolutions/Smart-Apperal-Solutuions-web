ALTER TYPE public.image_category
  ADD VALUE IF NOT EXISTS 'featured_product_card';

ALTER TYPE public.image_category
  ADD VALUE IF NOT EXISTS 'workshop_hero';
