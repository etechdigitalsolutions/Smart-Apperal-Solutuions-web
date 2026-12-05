-- =============================================================
-- Dynamic Image Management System
-- Migration: 20261128000000_dynamic_image_management.sql
-- =============================================================

-- ─── 1. EXTENSION ────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── 2. ENUM: image categories ───────────────────────────────
DO $$ BEGIN
  CREATE TYPE image_category AS ENUM (
    'product',
    'product_gallery',
    'product_thumbnail',
    'promotional',
    'hero_banner',
    'category',
    'subcategory',
    'brand',
    'user_avatar',
    'blog',
    'homepage',
    'misc'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── 3. MAIN TABLE: website_images ───────────────────────────
CREATE TABLE IF NOT EXISTS website_images (
  image_id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bucket_name       TEXT NOT NULL DEFAULT 'website-images',
  storage_path      TEXT NOT NULL,                   -- e.g. products/abc123/main.webp
  file_name         TEXT NOT NULL,
  mime_type         TEXT NOT NULL CHECK (mime_type IN (
                      'image/jpeg','image/png','image/webp',
                      'image/avif','image/gif','image/svg+xml'
                    )),
  file_size_bytes   BIGINT,
  width_px          INTEGER,
  height_px         INTEGER,
  category          image_category NOT NULL,
  entity_type       TEXT,                             -- 'product' | 'category' | 'user' | 'campaign' etc.
  entity_id         TEXT,                             -- FK-like reference (kept as text for flexibility)
  alt_text          TEXT DEFAULT '',
  caption           TEXT DEFAULT '',
  display_order     INTEGER NOT NULL DEFAULT 0,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  is_public         BOOLEAN NOT NULL DEFAULT TRUE,
  -- Promotional scheduling
  promo_start_at    TIMESTAMPTZ,
  promo_end_at      TIMESTAMPTZ,
  -- Audit
  uploaded_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 4. INDEXES ──────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_website_images_category    ON website_images (category);
CREATE INDEX IF NOT EXISTS idx_website_images_entity      ON website_images (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_website_images_active      ON website_images (is_active, category);
CREATE INDEX IF NOT EXISTS idx_website_images_promo_sched ON website_images (promo_start_at, promo_end_at)
  WHERE category IN ('promotional','hero_banner');
CREATE INDEX IF NOT EXISTS idx_website_images_uploaded_by ON website_images (uploaded_by);
CREATE INDEX IF NOT EXISTS idx_website_images_order       ON website_images (display_order);

-- ─── 5. UNIQUE: one primary image per entity ─────────────────
-- (product can have one main image, one thumbnail per entity)
CREATE UNIQUE INDEX IF NOT EXISTS idx_website_images_primary_product
  ON website_images (entity_id)
  WHERE category = 'product' AND entity_type = 'product';

-- ─── 6. TRIGGER: auto-update updated_at ──────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_website_images_updated_at ON website_images;
CREATE TRIGGER trg_website_images_updated_at
  BEFORE UPDATE ON website_images
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 7. VIEW: active promotional banners ─────────────────────
CREATE OR REPLACE VIEW web_active_banners AS
SELECT
  image_id,
  storage_path,
  bucket_name,
  alt_text,
  caption,
  display_order,
  promo_start_at,
  promo_end_at,
  entity_id  AS campaign_id,
  created_at
FROM website_images
WHERE
  is_active  = TRUE
  AND is_public = TRUE
  AND category IN ('promotional', 'hero_banner')
  AND (promo_start_at IS NULL OR promo_start_at <= NOW())
  AND (promo_end_at   IS NULL OR promo_end_at   >= NOW())
ORDER BY display_order ASC, created_at DESC;

-- ─── 8. VIEW: active category images ─────────────────────────
CREATE OR REPLACE VIEW web_category_images AS
SELECT
  image_id,
  entity_id  AS category_id,
  storage_path,
  bucket_name,
  alt_text,
  display_order,
  is_active
FROM website_images
WHERE
  category IN ('category','subcategory','product_thumbnail')
  AND is_active = TRUE
ORDER BY entity_id, display_order;

-- ─── 9. RLS: enable and define policies ──────────────────────
ALTER TABLE website_images ENABLE ROW LEVEL SECURITY;

-- Public: anyone can read active public images
CREATE POLICY "Public read active images"
  ON website_images FOR SELECT
  USING (is_active = TRUE AND is_public = TRUE);

-- Staff/admin: full access (account_kind = 'staff' in JWT claims)
CREATE POLICY "Staff full access"
  ON website_images FOR ALL
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'account_kind') = 'staff'
  );

-- Authenticated user: can read their own private images
CREATE POLICY "Owner reads own images"
  ON website_images FOR SELECT
  USING (
    auth.uid() = uploaded_by
    AND is_active = TRUE
  );

-- Authenticated user: can update/delete their own avatar only
CREATE POLICY "Owner manages own avatar"
  ON website_images FOR UPDATE
  USING (
    auth.uid() = uploaded_by
    AND category = 'user_avatar'
  );

CREATE POLICY "Owner deletes own avatar"
  ON website_images FOR DELETE
  USING (
    auth.uid() = uploaded_by
    AND category = 'user_avatar'
  );

-- ─── 10. STORAGE BUCKET (declarative — apply via dashboard or CLI) ──
-- Run these statements in Supabase SQL editor or via CLI:
--
-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES (
--   'website-images',
--   'website-images',
--   TRUE,
--   5242880,  -- 5 MB
--   ARRAY['image/jpeg','image/png','image/webp','image/avif','image/gif']
-- )
-- ON CONFLICT (id) DO NOTHING;
--
-- Storage policies (apply in Supabase dashboard > Storage > Policies):
--
-- Policy 1 — Public read on website-images bucket
-- CREATE POLICY "Public image read"
--   ON storage.objects FOR SELECT
--   USING (bucket_id = 'website-images');
--
-- Policy 2 — Staff can upload/delete
-- CREATE POLICY "Staff upload images"
--   ON storage.objects FOR INSERT
--   WITH CHECK (
--     bucket_id = 'website-images'
--     AND (auth.jwt() -> 'app_metadata' ->> 'account_kind') = 'staff'
--   );
--
-- Policy 3 — Authenticated users can upload to avatars/ folder
-- CREATE POLICY "User avatar upload"
--   ON storage.objects FOR INSERT
--   WITH CHECK (
--     bucket_id = 'website-images'
--     AND (storage.foldername(name))[1] = 'avatars'
--     AND auth.uid() IS NOT NULL
--   );
--
-- Policy 4 — Users can replace/delete their own avatar
-- CREATE POLICY "User avatar update"
--   ON storage.objects FOR UPDATE
--   USING (
--     bucket_id = 'website-images'
--     AND (storage.foldername(name))[1] = 'avatars'
--     AND owner = auth.uid()
--   );
