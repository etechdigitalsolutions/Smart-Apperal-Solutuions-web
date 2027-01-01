ALTER TABLE public.website_images
  DROP CONSTRAINT IF EXISTS website_images_entity_type_check;

ALTER TABLE public.website_images
  ADD CONSTRAINT website_images_entity_type_check
  CHECK (
    entity_type IS NULL OR entity_type IN (
      'product', 'category', 'subcategory', 'brand', 'user',
      'promotion', 'blog', 'homepage', 'inquiry',
      'featured_product', 'workshop_hero'
    )
  );

ALTER TABLE public.featured_product_items
  ADD COLUMN IF NOT EXISTS card_image_id uuid NULL
    REFERENCES public.website_images(image_id) ON DELETE SET NULL;

DROP INDEX IF EXISTS public.idx_website_images_promo_schedule;

CREATE INDEX idx_website_images_promo_schedule
  ON public.website_images (category, is_active, promo_start_at, promo_end_at)
  WHERE category IN (
    'promotional', 'hero_banner', 'featured_product_card', 'workshop_hero'
  );
