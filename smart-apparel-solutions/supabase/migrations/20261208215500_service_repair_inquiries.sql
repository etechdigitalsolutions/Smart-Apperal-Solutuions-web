-- Secure customer-owned service inquiries and their private image metadata.
-- The inquiry tables are part of the backend schema and are not created here.
-- Trying to create them here would break the migration if they already exist, and would
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.inquiries') IS NULL
    OR to_regclass('public.inquiry_images') IS NULL THEN
    RAISE EXCEPTION
      'Service inquiry tables public.inquiries and public.inquiry_images must exist before this migration.';
  END IF;

  IF to_regprocedure('public.auth_account_kind()') IS NULL
    OR to_regprocedure('public.auth_customer_id()') IS NULL THEN
    RAISE EXCEPTION
      'Service inquiry policies require public.auth_account_kind() and public.auth_customer_id().';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inquiries'
      AND column_name = 'inquiry_id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inquiries'
      AND column_name = 'website_customer_id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inquiry_images'
      AND column_name = 'inquiry_id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inquiry_images'
      AND column_name = 'storage_path'
  ) THEN
    RAISE EXCEPTION
      'The inquiry schema must include inquiries.inquiry_id, inquiries.website_customer_id, inquiry_images.inquiry_id and inquiry_images.storage_path.';
  END IF;
END
$$;

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service inquiry staff access" ON public.inquiries;
DROP POLICY IF EXISTS "Service inquiry customer select" ON public.inquiries;
DROP POLICY IF EXISTS "Service inquiry customer insert" ON public.inquiries;
DROP POLICY IF EXISTS "Service inquiry ownership boundary" ON public.inquiries;

CREATE POLICY "Service inquiry staff access"
  ON public.inquiries FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

CREATE POLICY "Service inquiry customer select"
  ON public.inquiries FOR SELECT TO authenticated
  USING (
    public.auth_account_kind() = 'customer'
    AND website_customer_id::text = public.auth_customer_id()::text
  );

CREATE POLICY "Service inquiry customer insert"
  ON public.inquiries FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_account_kind() = 'customer'
    AND website_customer_id::text = public.auth_customer_id()::text
  );

-- A restrictive policy also bounds any other permissive policies on this table.
CREATE POLICY "Service inquiry ownership boundary"
  ON public.inquiries AS RESTRICTIVE FOR ALL TO public
  USING (
    public.auth_account_kind() = 'staff'
    OR (
      public.auth_account_kind() = 'customer'
      AND website_customer_id::text = public.auth_customer_id()::text
    )
  )
  WITH CHECK (
    public.auth_account_kind() = 'staff'
    OR (
      public.auth_account_kind() = 'customer'
      AND website_customer_id::text = public.auth_customer_id()::text
    )
  );

DROP POLICY IF EXISTS "Service inquiry image staff access" ON public.inquiry_images;
DROP POLICY IF EXISTS "Service inquiry image customer select" ON public.inquiry_images;
DROP POLICY IF EXISTS "Service inquiry image customer insert" ON public.inquiry_images;
DROP POLICY IF EXISTS "Service inquiry image customer delete" ON public.inquiry_images;
DROP POLICY IF EXISTS "Service inquiry image ownership boundary" ON public.inquiry_images;

CREATE POLICY "Service inquiry image staff access"
  ON public.inquiry_images FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

CREATE POLICY "Service inquiry image customer select"
  ON public.inquiry_images FOR SELECT TO authenticated
  USING (
    public.auth_account_kind() = 'customer'
    AND EXISTS (
      SELECT 1
      FROM public.inquiries AS parent
      WHERE parent.inquiry_id = inquiry_images.inquiry_id
        AND parent.website_customer_id::text = public.auth_customer_id()::text
    )
  );

CREATE POLICY "Service inquiry image customer insert"
  ON public.inquiry_images FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_account_kind() = 'customer'
    AND EXISTS (
      SELECT 1
      FROM public.inquiries AS parent
      WHERE parent.inquiry_id = inquiry_images.inquiry_id
        AND parent.website_customer_id::text = public.auth_customer_id()::text
    )
  );

CREATE POLICY "Service inquiry image customer delete"
  ON public.inquiry_images FOR DELETE TO authenticated
  USING (
    public.auth_account_kind() = 'customer'
    AND EXISTS (
      SELECT 1
      FROM public.inquiries AS parent
      WHERE parent.inquiry_id = inquiry_images.inquiry_id
        AND parent.website_customer_id::text = public.auth_customer_id()::text
    )
  );

CREATE POLICY "Service inquiry image ownership boundary"
  ON public.inquiry_images AS RESTRICTIVE FOR ALL TO public
  USING (
    public.auth_account_kind() = 'staff'
    OR (
      public.auth_account_kind() = 'customer'
      AND EXISTS (
        SELECT 1
        FROM public.inquiries AS parent
        WHERE parent.inquiry_id = inquiry_images.inquiry_id
          AND parent.website_customer_id::text = public.auth_customer_id()::text
      )
    )
  )
  WITH CHECK (
    public.auth_account_kind() = 'staff'
    OR (
      public.auth_account_kind() = 'customer'
      AND EXISTS (
        SELECT 1
        FROM public.inquiries AS parent
        WHERE parent.inquiry_id = inquiry_images.inquiry_id
          AND parent.website_customer_id::text = public.auth_customer_id()::text
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.inquiries TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.inquiry_images TO authenticated;

-- Permit compensating cleanup only within the authenticated customer's own folder.
DROP POLICY IF EXISTS "Service inquiry customer image cleanup" ON storage.objects;
CREATE POLICY "Service inquiry customer image cleanup"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'inquiry-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

COMMIT;
