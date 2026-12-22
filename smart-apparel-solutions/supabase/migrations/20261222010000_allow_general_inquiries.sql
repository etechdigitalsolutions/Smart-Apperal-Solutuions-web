BEGIN;

DO $$
DECLARE
  inquiry_type_attribute smallint;
  type_constraint_count integer;
  type_constraint_name text;
  type_constraint_definition text;
  type_constraint_expression text;
BEGIN
  IF to_regclass('public.inquiries') IS NULL THEN
    RAISE EXCEPTION 'The public.inquiries table must exist before this migration.';
  END IF;

  SELECT attnum
  INTO inquiry_type_attribute
  FROM pg_attribute
  WHERE attrelid = 'public.inquiries'::regclass
    AND attname = 'inquiry_type'
    AND NOT attisdropped;

  IF inquiry_type_attribute IS NULL THEN
    RAISE EXCEPTION 'The public.inquiries.inquiry_type column is required.';
  END IF;

  SELECT count(*)
  INTO type_constraint_count
  FROM pg_constraint AS constraint_row
  WHERE constraint_row.conrelid = 'public.inquiries'::regclass
    AND constraint_row.contype = 'c'
    AND constraint_row.conkey = ARRAY[inquiry_type_attribute]::smallint[]
    AND (
      pg_get_constraintdef(constraint_row.oid) ILIKE '% ANY (%'
      OR pg_get_constraintdef(constraint_row.oid) ILIKE '% IN (%'
    );

  IF type_constraint_count <> 1 THEN
    RAISE EXCEPTION
      'Expected one inquiry_type allowlist constraint on public.inquiries; found %.',
      type_constraint_count;
  END IF;

  SELECT constraint_row.conname, pg_get_constraintdef(constraint_row.oid)
  INTO type_constraint_name, type_constraint_definition
  FROM pg_constraint AS constraint_row
  WHERE constraint_row.conrelid = 'public.inquiries'::regclass
    AND constraint_row.contype = 'c'
    AND constraint_row.conkey = ARRAY[inquiry_type_attribute]::smallint[]
    AND (
      pg_get_constraintdef(constraint_row.oid) ILIKE '% ANY (%'
      OR pg_get_constraintdef(constraint_row.oid) ILIKE '% IN (%'
    );

  IF type_constraint_definition ILIKE '%''General''%' THEN
    RETURN;
  END IF;

  type_constraint_expression := substring(
    type_constraint_definition
    FROM 8
    FOR char_length(type_constraint_definition) - 8
  );

  EXECUTE format(
    'ALTER TABLE public.inquiries DROP CONSTRAINT %I',
    type_constraint_name
  );
  EXECUTE format(
    'ALTER TABLE public.inquiries ADD CONSTRAINT %I CHECK ((%s) OR inquiry_type = %L)',
    type_constraint_name,
    type_constraint_expression,
    'General'
  );
END
$$;

COMMIT;
