BEGIN;

CREATE TABLE IF NOT EXISTS public.featured_product_campaigns (
  campaign_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Featured Products',
  subtitle text NOT NULL DEFAULT 'Discover exclusive deals and special prices on selected products.',
  promo_start_at timestamptz,
  promo_end_at timestamptz,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.featured_product_items (
  campaign_id uuid NOT NULL REFERENCES public.featured_product_campaigns(campaign_id) ON DELETE CASCADE,
  item_id text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, item_id),
  CONSTRAINT featured_product_item_order_check CHECK (display_order >= 0)
);

ALTER TABLE public.featured_product_campaigns
  ADD CONSTRAINT featured_product_campaign_schedule_check
  CHECK (promo_start_at IS NULL OR promo_end_at IS NULL OR promo_end_at > promo_start_at);

CREATE UNIQUE INDEX IF NOT EXISTS featured_product_one_published_campaign
  ON public.featured_product_campaigns ((is_published))
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS featured_product_items_order
  ON public.featured_product_items (campaign_id, display_order);

CREATE OR REPLACE FUNCTION public.set_featured_product_campaign_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS featured_product_campaign_updated_at ON public.featured_product_campaigns;
CREATE TRIGGER featured_product_campaign_updated_at
  BEFORE UPDATE ON public.featured_product_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_featured_product_campaign_updated_at();

ALTER TABLE public.featured_product_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.featured_product_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published featured campaigns" ON public.featured_product_campaigns;
CREATE POLICY "Public reads published featured campaigns"
  ON public.featured_product_campaigns FOR SELECT
  USING (
    is_published = true
    AND (promo_start_at IS NULL OR promo_start_at <= now())
    AND (promo_end_at IS NULL OR promo_end_at >= now())
  );

DROP POLICY IF EXISTS "Staff manages featured campaigns" ON public.featured_product_campaigns;
CREATE POLICY "Staff manages featured campaigns"
  ON public.featured_product_campaigns FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

DROP POLICY IF EXISTS "Public reads published featured items" ON public.featured_product_items;
CREATE POLICY "Public reads published featured items"
  ON public.featured_product_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.featured_product_campaigns campaign
      WHERE campaign.campaign_id = featured_product_items.campaign_id
        AND campaign.is_published = true
        AND (campaign.promo_start_at IS NULL OR campaign.promo_start_at <= now())
        AND (campaign.promo_end_at IS NULL OR campaign.promo_end_at >= now())
    )
  );

DROP POLICY IF EXISTS "Staff manages featured items" ON public.featured_product_items;
CREATE POLICY "Staff manages featured items"
  ON public.featured_product_items FOR ALL TO authenticated
  USING (public.auth_account_kind() = 'staff')
  WITH CHECK (public.auth_account_kind() = 'staff');

GRANT SELECT ON public.featured_product_campaigns, public.featured_product_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.featured_product_campaigns, public.featured_product_items TO authenticated;

COMMIT;
