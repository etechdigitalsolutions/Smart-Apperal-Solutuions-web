# API Contract: Featured Product Card Images & "Make more. Make it better." Hero Category

> Smart Apparel Solutions / eTech SmartStock — Supabase REST & Storage Contract for Storefront Frontend

## 1. Base Configuration

| Item | Value |
|---|---|
| Supabase REST Base | `https://gwnmblepsamxxemnckgl.supabase.co/rest/v1` |
| Public Storage Base | `https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/` |
| Auth (Storefront Read) | `apikey: <SUPABASE_ANON_KEY>` (RLS permits public `SELECT` on active/published rows inside their schedule window) |
| Timezone | Store/query in UTC (`timestamptz`); display & schedule UI in `Asia/Colombo` (`UTC+05:30`) |

---

## 2. New Image Categories (`public.image_category`)

Two new enum values extend the existing `public.image_category` enum (alongside `promotional`, `hero_banner`, `product`, etc.):

| Category (`image_category`) | Purpose | Recommended Aspect Ratio | Max File Size |
|---|---|---|---|
| `featured_product_card` | Separate promotional/offer card artwork for a product in the **Featured Products** carousel (distinct from the standard catalogue photo) | `4:5` or `1:1` (e.g. `800×1000px` or `800×800px`) | 5 MB (`image/webp`, `image/png`, `image/jpeg`) |
| `workshop_hero` | Dedicated showcase slides for the **"Make more. Make it better."** (*The Workshop Partner*) hero carousel | `16:10` / `4:3` (e.g. `1200×800px`) | 5 MB (`image/webp`, `image/png`, `image/jpeg`) |

### Storage Path Conventions (bucket: `website-images`)

```text
featured-cards/{item_id}/{uuid}.{ext}     # category = 'featured_product_card'
workshop-hero/{uuid}.{ext}                # category = 'workshop_hero'
```

Construct public URLs as:

```text
https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/{storage_path}
```

---

## 3. Database Migration SQL (Backend Prerequisite)

```sql
-- 1. Extend image_category enum
ALTER TYPE public.image_category ADD VALUE IF NOT EXISTS 'featured_product_card';
ALTER TYPE public.image_category ADD VALUE IF NOT EXISTS 'workshop_hero';

-- 2. Allow 'featured_product' and 'workshop_hero' entity_type values on website_images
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

-- 3. Link an optional separate card image directly to each featured campaign product
ALTER TABLE public.featured_product_items
  ADD COLUMN IF NOT EXISTS card_image_id uuid NULL
    REFERENCES public.website_images(image_id) ON DELETE SET NULL;

-- 4. Include new categories in the promo schedule index
DROP INDEX IF EXISTS idx_website_images_promo_schedule;
CREATE INDEX idx_website_images_promo_schedule
  ON public.website_images (category, is_active, promo_start_at, promo_end_at)
  WHERE category IN ('promotional', 'hero_banner', 'featured_product_card', 'workshop_hero');
```

---

## 4. Endpoint A — Active Featured Products Campaign (with Card Image)

Returns the currently published campaign (within its `promo_start_at` / `promo_end_at` window) and its ordered items, including each item's optional dedicated card image.

### Request (PostgREST)

```http
GET /rest/v1/featured_product_campaigns?select=campaign_id,title,subtitle,promo_start_at,promo_end_at,is_published,updated_at,featured_product_items(item_id,display_order,card_image_id,website_images:card_image_id(image_id,storage_path,alt_text,caption,link_url,width,height,device_variant,is_active))&is_published=eq.true&order=updated_at.desc&limit=1
apikey: <SUPABASE_ANON_KEY>
```

> RLS (`featured_campaigns_public_read`) automatically filters to `is_published = true` and `promo_start_at <= now() < promo_end_at`.

### Example Response (`200 OK`)

```json
[
  {
    "campaign_id": "a4d9f12c-8b11-4f42-9c8a-0f1b2c3d4e5f",
    "title": "Featured Products",
    "subtitle": "Discover exclusive deals and special prices on selected products.",
    "promo_start_at": "2026-12-27T06:34:00.000Z",
    "promo_end_at": "2027-01-01T10:37:00.000Z",
    "is_published": true,
    "updated_at": "2026-12-27T06:35:12.000Z",
    "featured_product_items": [
      {
        "item_id": "ITEM000019",
        "display_order": 0,
        "card_image_id": "c7e2b910-1a23-4567-89ab-cdef01234567",
        "website_images": {
          "image_id": "c7e2b910-1a23-4567-89ab-cdef01234567",
          "storage_path": "featured-cards/ITEM000019/c7e2b910.webp",
          "alt_text": "Overlock / Serger Machine - Flash Offer",
          "caption": "48-Hour Flash Sale",
          "link_url": "/products/ITEM000019",
          "width": 800,
          "height": 1000,
          "device_variant": "all",
          "is_active": true
        }
      },
      {
        "item_id": "ITEM000018",
        "display_order": 1,
        "card_image_id": null,
        "website_images": null
      }
    ]
  }
]
```

### Alternative: Query All Active `featured_product_card` Images Directly

```http
GET /rest/v1/website_images?select=image_id,entity_id,storage_path,alt_text,caption,link_url,display_order,width,height,device_variant,promo_start_at,promo_end_at&category=eq.featured_product_card&is_active=eq.true&is_public=eq.true&order=display_order.asc,created_at.desc
apikey: <SUPABASE_ANON_KEY>
```

- `entity_id` maps to `item_id` (e.g. `"ITEM000019"`).

### Frontend Resolution & Fallback Rules

1. **Sort** `featured_product_items` by `display_order ASC`.
2. **Card image only (no default product image):**
   - Return and render **only** the dedicated `featured_product_card` image referenced by `card_image_id` (`website_images.is_active === true`):
     `PUBLIC_STORAGE_BASE + website_images.storage_path`
   - Do **not** include or fall back to default product images (`web_catalogue.image_url` / `category = 'product'`) in the featured image array.
   - If `card_image_id` is `null` (or inactive), return `null` / an empty image field.
3. **Countdown timer:** Drive from `campaign.promo_end_at` (ISO-8601 UTC string). Hide timer when `promo_end_at` is `null` or already past.
4. **Click target:** Use `website_images.link_url` if provided; otherwise route to `/products/{item_id}`.
5. **Empty state:** If the response array is `[]` (no active published campaign), hide the Featured Products section.

---

## 5. Endpoint B — "Make more. Make it better." Hero Images (`workshop_hero`)

Fetches ordered, active showcase slides for the right-hand hero card beside the *"Make more. Make it better."* copy.

### Request (PostgREST)

```http
GET /rest/v1/website_images?select=image_id,storage_path,file_name,alt_text,caption,link_url,entity_type,entity_id,display_order,width,height,device_variant,promo_start_at,promo_end_at,created_at&category=eq.workshop_hero&is_active=eq.true&is_public=eq.true&order=display_order.asc,created_at.desc
apikey: <SUPABASE_ANON_KEY>
```

### Example Response (`200 OK`)

```json
[
  {
    "image_id": "e1f2a3b4-5678-49ab-cdef-0123456789ab",
    "storage_path": "workshop-hero/worlden-wd-2025-hero.webp",
    "file_name": "worlden-wd-2025-hero.webp",
    "alt_text": "WORLDEN WD-2025 Stepper Motor Lockstitch Machine with Pattern Stitch",
    "caption": "Available now",
    "link_url": "/products/ITEM000013",
    "entity_type": "product",
    "entity_id": "ITEM000013",
    "display_order": 0,
    "width": 1200,
    "height": 800,
    "device_variant": "all",
    "promo_start_at": null,
    "promo_end_at": null,
    "created_at": "2026-12-28T04:10:00.000Z"
  },
  {
    "image_id": "f2a3b4c5-6789-40bc-def1-123456789abc",
    "storage_path": "workshop-hero/juki-overlock-hero.webp",
    "file_name": "juki-overlock-hero.webp",
    "alt_text": "Industrial Overlock Series for Apparel Workshops",
    "caption": "New arrival",
    "link_url": "/products/ITEM000019",
    "entity_type": "product",
    "entity_id": "ITEM000019",
    "display_order": 1,
    "width": 1200,
    "height": 800,
    "device_variant": "desktop",
    "promo_start_at": null,
    "promo_end_at": null,
    "created_at": "2026-12-28T04:12:00.000Z"
  }
]
```

### Field Mapping for Hero Carousel Card

| UI Element | Source Field | Fallback |
|---|---|---|
| Slide Image | `PUBLIC_STORAGE_BASE + storage_path` | Hide slide if load fails |
| Slide Counter (`03 / 03`) | `{String(idx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}` | — |
| Eyebrow / Status Label (*"Available now"*) | `caption` | `"Available now"` |
| Headline / Machine Name | `alt_text` | Product name from `web_catalogue` using `entity_id` |
| Slide Link | `link_url` | `/products/{entity_id}` if `entity_id` is set, else `/equipment` |
| Device Filtering | Filter `device_variant === 'all' \|\| device_variant === currentDevice` (`'desktop'` / `'mobile'`) | Show `'all'` |
| Schedule Filtering | Keep rows where `(promo_start_at == null \|\| promo_start_at <= now)` and `(promo_end_at == null \|\| promo_end_at > now)` | Always visible when both are `null` |

---

## 6. TypeScript Interfaces for the Storefront

```ts
export const WEBSITE_IMAGES_PUBLIC_BASE =
  "https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/";

export type ImageCategory =
  | "product"
  | "product_gallery"
  | "product_thumbnail"
  | "promotional"
  | "hero_banner"
  | "featured_product_card"
  | "workshop_hero"
  | "category"
  | "subcategory"
  | "brand"
  | "user_avatar"
  | "blog"
  | "homepage"
  | "misc";

export interface WebsiteImageRecord {
  image_id: string;
  storage_path: string;
  file_name?: string;
  alt_text: string | null;
  caption: string | null;
  link_url: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  display_order?: number;
  width: number | null;
  height: number | null;
  device_variant: "all" | "desktop" | "mobile";
  is_active?: boolean;
  promo_start_at?: string | null;
  promo_end_at?: string | null;
  created_at?: string;
}

export interface FeaturedProductItemWithCard {
  item_id: string;
  display_order: number;
  card_image_id: string | null;
  website_images: WebsiteImageRecord | null;
}

export interface FeaturedProductCampaignResponse {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
  updated_at: string;
  featured_product_items: FeaturedProductItemWithCard[];
}

export function getPublicImageUrl(storagePath: string): string {
  return `${WEBSITE_IMAGES_PUBLIC_BASE}${storagePath.replace(/^\/+/, "")}`;
}
```

---

## 7. Admin Panel Follow-Up Checklist

1. Run the SQL migration from Section 3 in Supabase SQL Editor.
2. Add an **Upload / Replace Card Image** control on each selected row inside **Featured Products Campaign** (saves with `category = 'featured_product_card'`, `entity_type = 'featured_product'`, `entity_id = item_id`, and links `featured_product_items.card_image_id`).
3. Add **`workshop_hero` ("Make more. Make it better." Hero)** to the Image Category dropdown in **Image Management** so staff can upload, reorder, caption, and schedule those slides.
