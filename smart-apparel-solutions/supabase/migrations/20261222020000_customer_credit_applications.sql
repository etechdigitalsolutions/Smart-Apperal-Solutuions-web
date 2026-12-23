BEGIN;

DO $$
DECLARE
  customer_id_type text;
BEGIN
  IF to_regclass('public.website_customers') IS NULL THEN
    RAISE EXCEPTION
      'The public.website_customers table must exist before this migration.';
  END IF;
  IF to_regprocedure('public.auth_account_kind()') IS NULL
    OR to_regprocedure('public.auth_customer_id()') IS NULL THEN
    RAISE EXCEPTION
      'Credit application policies require public.auth_account_kind() and public.auth_customer_id().';
  END IF;
  IF to_regclass('public.credit_applications') IS NOT NULL THEN
    RAISE EXCEPTION
      'The public.credit_applications table already exists; inspect it before applying this migration.';
  END IF;

  SELECT format_type(attribute.atttypid, attribute.atttypmod)
  INTO customer_id_type
  FROM pg_attribute AS attribute
  WHERE attribute.attrelid = 'public.website_customers'::regclass
    AND attribute.attname = 'website_customer_id'
    AND NOT attribute.attisdropped;

  IF customer_id_type IS NULL THEN
    RAISE EXCEPTION
      'The public.website_customers.website_customer_id column is required.';
  END IF;

  EXECUTE format(
    'CREATE TABLE public.credit_applications (
      application_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      website_customer_id %s NOT NULL
        REFERENCES public.website_customers(website_customer_id) ON DELETE RESTRICT,
      requested_credit_limit numeric(12, 2) NOT NULL
        CHECK (requested_credit_limit > 0),
      business_name text
        CHECK (business_name IS NULL OR char_length(business_name) <= 160),
      business_registration_number text
        CHECK (business_registration_number IS NULL OR char_length(business_registration_number) <= 80),
      contact_person text NOT NULL
        CHECK (char_length(contact_person) BETWEEN 2 AND 120),
      contact_number text NOT NULL
        CHECK (char_length(contact_number) BETWEEN 7 AND 32),
      email text NOT NULL
        CHECK (char_length(email) BETWEEN 3 AND 254),
      business_address text NOT NULL
        CHECK (char_length(business_address) BETWEEN 8 AND 500),
      reason text NOT NULL
        CHECK (char_length(reason) BETWEEN 10 AND 2000),
      additional_information text
        CHECK (additional_information IS NULL OR char_length(additional_information) <= 3000),
      status text NOT NULL DEFAULT %L
        CHECK (status IN (%L, %L, %L, %L)),
      created_at timestamptz NOT NULL DEFAULT now()
    )',
    customer_id_type,
    'Pending',
    'Pending',
    'Under Review',
    'Approved',
    'Rejected'
  );
END
$$;

CREATE INDEX credit_applications_customer_created_idx
  ON public.credit_applications (website_customer_id, created_at DESC);

CREATE UNIQUE INDEX credit_applications_one_open_per_customer_idx
  ON public.credit_applications (website_customer_id)
  WHERE status IN ('Pending', 'Under Review');

ALTER TABLE public.credit_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.credit_applications FROM anon, PUBLIC;
GRANT SELECT, INSERT ON TABLE public.credit_applications TO authenticated;
GRANT UPDATE (status) ON TABLE public.credit_applications TO authenticated;

CREATE POLICY "Credit applications customer select"
  ON public.credit_applications FOR SELECT TO authenticated
  USING (
    public.auth_account_kind() = 'customer'
    AND website_customer_id::text = public.auth_customer_id()::text
  );

CREATE POLICY "Credit applications customer insert"
  ON public.credit_applications FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_account_kind() = 'customer'
    AND website_customer_id::text = public.auth_customer_id()::text
    AND status = 'Pending'
  );

CREATE POLICY "Credit applications staff select"
  ON public.credit_applications FOR SELECT TO authenticated
  USING (public.auth_account_kind() = 'staff');

CREATE POLICY "Credit applications staff update"
  ON public.credit_applications FOR UPDATE TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

NOTIFY pgrst, 'reload schema';

COMMIT;
