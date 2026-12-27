BEGIN;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.featured_product_campaigns, public.featured_product_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.featured_product_campaigns, public.featured_product_items TO authenticated;

DROP POLICY IF EXISTS "Staff manages featured campaigns"
  ON public.featured_product_campaigns;
CREATE POLICY "Staff manages featured campaigns"
  ON public.featured_product_campaigns FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

DROP POLICY IF EXISTS "Staff manages featured items"
  ON public.featured_product_items;
CREATE POLICY "Staff manages featured items"
  ON public.featured_product_items FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

NOTIFY pgrst, 'reload schema';

COMMIT;
