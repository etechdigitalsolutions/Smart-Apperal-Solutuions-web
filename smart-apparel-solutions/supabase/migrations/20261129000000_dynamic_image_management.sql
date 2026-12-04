-- Align the earlier image migration with IMAGE_MANAGEMENT_API_DOCUMENTATION.md.
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.auth_account_kind()') IS NULL
    OR to_regprocedure('public.auth_customer_id()') IS NULL THEN
    RAISE EXCEPTION
      'Image policies require public.auth_account_kind() and public.auth_customer_id() from the backend schema.';
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'width_px'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'width'
  ) THEN
    ALTER TABLE public.website_images RENAME COLUMN width_px TO width;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'height_px'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'height'
  ) THEN
    ALTER TABLE public.website_images RENAME COLUMN height_px TO height;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'uploaded_by'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'website_images'
      AND column_name = 'uploaded_by_auth_id'
  ) THEN
    ALTER TABLE public.website_images RENAME COLUMN uploaded_by TO uploaded_by_auth_id;
  END IF;
END
$$;

ALTER TABLE public.website_images
  ADD COLUMN IF NOT EXISTS device_variant text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS link_url text;

ALTER TABLE public.website_images
  DROP CONSTRAINT IF EXISTS website_images_mime_type_check,
  DROP CONSTRAINT IF EXISTS website_images_device_variant_check,
  ADD CONSTRAINT website_images_mime_type_check
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif')) NOT VALID,
  ADD CONSTRAINT website_images_device_variant_check
    CHECK (device_variant IN ('all', 'desktop', 'mobile')) NOT VALID;

ALTER TABLE public.website_images
  DROP CONSTRAINT IF EXISTS website_images_file_size_bytes_range_check,
  DROP CONSTRAINT IF EXISTS website_images_width_positive_check,
  DROP CONSTRAINT IF EXISTS website_images_height_positive_check,
  DROP CONSTRAINT IF EXISTS website_images_promo_time_check,
  ADD CONSTRAINT website_images_file_size_bytes_range_check
    CHECK (file_size_bytes BETWEEN 1 AND 5242880) NOT VALID,
  ADD CONSTRAINT website_images_width_positive_check
    CHECK (width IS NULL OR width > 0) NOT VALID,
  ADD CONSTRAINT website_images_height_positive_check
    CHECK (height IS NULL OR height > 0) NOT VALID,
  ADD CONSTRAINT website_images_promo_time_check
    CHECK (
      promo_start_at IS NULL
      OR promo_end_at IS NULL
      OR promo_end_at > promo_start_at
    ) NOT VALID;

DROP INDEX IF EXISTS public.idx_website_images_uploaded_by;
CREATE INDEX IF NOT EXISTS idx_website_images_uploaded_by_auth_id
  ON public.website_images (uploaded_by_auth_id);

DROP POLICY IF EXISTS "Owner reads own images" ON public.website_images;
DROP POLICY IF EXISTS "Owner manages own avatar" ON public.website_images;
DROP POLICY IF EXISTS "Owner deletes own avatar" ON public.website_images;
DROP POLICY IF EXISTS "Customer inserts own avatar" ON public.website_images;
DROP POLICY IF EXISTS "Staff full access" ON public.website_images;

CREATE POLICY "Staff full access"
  ON public.website_images FOR ALL
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

CREATE POLICY "Owner reads own images"
  ON public.website_images FOR SELECT
  USING (
    auth.uid() = uploaded_by_auth_id
    AND entity_id = public.auth_customer_id()::text
    AND category = 'user_avatar'
    AND is_active = TRUE
  );

CREATE POLICY "Customer inserts own avatar"
  ON public.website_images FOR INSERT
  WITH CHECK (
    auth.uid() = uploaded_by_auth_id
    AND category = 'user_avatar'
    AND entity_type = 'user'
    AND entity_id = public.auth_customer_id()::text
  );

CREATE POLICY "Owner manages own avatar"
  ON public.website_images FOR UPDATE
  USING (
    auth.uid() = uploaded_by_auth_id
    AND category = 'user_avatar'
    AND entity_id = public.auth_customer_id()::text
  )
  WITH CHECK (
    auth.uid() = uploaded_by_auth_id
    AND category = 'user_avatar'
    AND entity_id = public.auth_customer_id()::text
  );

CREATE POLICY "Owner deletes own avatar"
  ON public.website_images FOR DELETE
  USING (
    auth.uid() = uploaded_by_auth_id
    AND category = 'user_avatar'
    AND entity_id = public.auth_customer_id()::text
  );

CREATE OR REPLACE VIEW public.web_active_banners
WITH (security_invoker = false) AS
SELECT
  image_id,
  storage_path,
  bucket_name,
  alt_text,
  caption,
  display_order,
  promo_start_at,
  promo_end_at,
  entity_id AS campaign_id,
  created_at,
  category,
  device_variant,
  link_url
FROM public.website_images
WHERE
  is_active = TRUE
  AND is_public = TRUE
  AND category IN ('promotional', 'hero_banner')
  AND (promo_start_at IS NULL OR promo_start_at <= NOW())
  AND (promo_end_at IS NULL OR promo_end_at >= NOW())
ORDER BY display_order ASC, created_at DESC;

CREATE OR REPLACE VIEW public.web_category_images
WITH (security_invoker = false) AS
SELECT
  image_id,
  entity_id AS category_id,
  storage_path,
  bucket_name,
  alt_text,
  display_order,
  is_active
FROM public.website_images
WHERE category IN ('category', 'subcategory')
  AND is_active = TRUE
  AND is_public = TRUE
ORDER BY entity_id, display_order;

GRANT USAGE ON TYPE public.image_category TO anon, authenticated;
GRANT SELECT ON public.website_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.website_images TO authenticated;
GRANT SELECT ON public.web_active_banners, public.web_category_images TO anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'website-images',
  'website-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'inquiry-images',
  'inquiry-images',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public image read" ON storage.objects;
DROP POLICY IF EXISTS "Staff upload images" ON storage.objects;
DROP POLICY IF EXISTS "User avatar upload" ON storage.objects;
DROP POLICY IF EXISTS "User avatar update" ON storage.objects;
DROP POLICY IF EXISTS "Staff website image access" ON storage.objects;
DROP POLICY IF EXISTS "Customer avatar insert" ON storage.objects;
DROP POLICY IF EXISTS "Customer avatar update" ON storage.objects;
DROP POLICY IF EXISTS "Customer avatar delete" ON storage.objects;
DROP POLICY IF EXISTS "Staff inquiry image access" ON storage.objects;
DROP POLICY IF EXISTS "Customer reads own inquiry images" ON storage.objects;
DROP POLICY IF EXISTS "Customer uploads own inquiry images" ON storage.objects;

CREATE POLICY "Public image read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'website-images');

CREATE POLICY "Staff website image access"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'website-images'
    AND public.auth_account_kind() = 'staff'
  )
  WITH CHECK (
    bucket_id = 'website-images'
    AND public.auth_account_kind() = 'staff'
  );

CREATE POLICY "Customer avatar insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'website-images'
    AND (storage.foldername(name))[1] = 'avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "Customer avatar update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'website-images'
    AND (storage.foldername(name))[1] = 'avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'website-images'
    AND (storage.foldername(name))[1] = 'avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "Customer avatar delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'website-images'
    AND (storage.foldername(name))[1] = 'avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "Staff inquiry image access"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'inquiry-images'
    AND public.auth_account_kind() = 'staff'
  )
  WITH CHECK (
    bucket_id = 'inquiry-images'
    AND public.auth_account_kind() = 'staff'
  );

CREATE POLICY "Customer reads own inquiry images"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'inquiry-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Customer uploads own inquiry images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'inquiry-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

COMMIT;
