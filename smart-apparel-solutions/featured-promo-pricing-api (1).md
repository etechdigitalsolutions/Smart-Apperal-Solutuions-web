# API Contract: Featured Products Promotional Pricing (Old Price & New Price)

> Smart Apparel Solutions / eTech SmartStock — Supabase REST Contract for Storefront Frontend

## 1. Base Configuration

| Item | Value |
|---|---|
| Supabase REST Base | `https://gwnmblepsamxxemnckgl.supabase.co/rest/v1` |
| Public Storage Base | `https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/` |
| Auth (Storefront Read) | `apikey: <SUPABASE_ANON_KEY>` (RLS allows public `SELECT` on published campaigns inside the active schedule window) |
| Timezone | Stored in UTC (`timestamptz`); display & countdown in `Asia/Colombo` (`UTC+05:30`) |

---

## 2. What Changed in the Database

`public.featured_product_items` now includes promotional pricing fields:

| Column | Type | Nullable | Storefront Usage |
|---|---|---|---|
| `original_price` | `numeric(12,2)` | Yes | Previous retail price before discount (display struck through when higher than `promo_price`) |
| `promo_price` | `numeric(12,2)` | Yes | Active discounted price for the Featured card (guaranteed `>= purchase_price` by Admin validation) |
| `card_image_id` | `uuid` | Yes | FK to `public.website_images(image_id)` for dedicated promotional card artwork |
| `price_changed_by` | `integer` | Yes | Internal staff audit (do not display on storefront) |
| `price_changed_by_name` | `text` | Yes | Internal staff audit (do not display on storefront) |
| `price_changed_at` | `timestamptz` | Yes | Internal staff audit (do not display on storefront) |

> Full historical changes are logged in **`public.item_price_history`** (staff-only RLS — **not** queried by the public storefront).

> Active batch `retail_price` values in `public.batches` are automatically updated when a staff member saves a promotional price change, so POS/checkout pricing stays in sync.

---

## 3. Endpoint — Active Featured Products Campaign (with Card Image & Old/New Price)

### Request (PostgREST)

```http
GET /rest/v1/featured_product_campaigns?select=campaign_id,title,subtitle,promo_start_at,promo_end_at,is_published,updated_at,featured_product_items(item_id,display_order,original_price,promo_price,card_image_id,website_images:card_image_id(image_id,storage_path,alt_text,caption,link_url,width,height,device_variant,is_active))&is_published=eq.true&order=updated_at.desc&limit=1
apikey: <SUPABASE_ANON_KEY>
```

### Example Response (`200 OK`)

```json
[
  {
    "campaign_id": "a4d9f12c-8b11-4f42-9c8a-0f1b2c3d4e5f",
    "title": "Featured Products",
    "subtitle": "Discover exclusive deals and special prices on selected products.",
    "promo_start_at": "2026-12-30T16:13:00.000Z",
    "promo_end_at": "2027-01-08T16:18:00.000Z",
    "is_published": true,
    "updated_at": "2026-12-30T16:20:05.000Z",
    "featured_product_items": [
      {
        "item_id": "ITEM000082",
        "display_order": 0,
        "original_price": 75000.00,
        "promo_price": 62000.00,
        "card_image_id": "c7e2b910-1a23-4567-89ab-cdef01234567",
        "website_images": {
          "image_id": "c7e2b910-1a23-4567-89ab-cdef01234567",
          "storage_path": "featured-cards/ITEM000082/1735575600000_featured-card-item000082.webp",
          "alt_text": "WORLDEN WD-246 | Cylinder bed",
          "caption": null,
          "link_url": "/products/ITEM000082",
          "width": 1000,
          "height": 1000,
          "device_variant": "all",
          "is_active": true
        }
      },
      {
        "item_id": "ITEM000035",
        "display_order": 1,
        "original_price": null,
        "promo_price": null,
        "card_image_id": null,
        "website_images": null
      }
    ]
  }
]
```

---

## 4. Frontend Display & Calculation Rules

1. **Sort** `featured_product_items` by `display_order ASC`.
2. **Active Price (`displayPrice`):**
   - If `promo_price !== null && promo_price > 0`, use `promo_price`.
   - Otherwise, fall back to the product's `price` from `web_catalogue`.
3. **Old / Struck-Through Price (`oldPrice`):**
   - Show `original_price` with strikethrough **only when**:
     `original_price !== null && promo_price !== null && original_price > promo_price`
4. **Savings Amount & Discount Percentage:**
   - `savingsAmount = original_price - promo_price` (e.g. `SAVE Rs. 13,000`)
   - `discountPercent = Math.round(((original_price - promo_price) / original_price) * 100)` (e.g. `17% OFF`)
5. **Card Image Only (no default product image):**
   - Send and render **only** the dedicated `featured_product_card` image (`website_images` linked via `card_image_id` where `is_active === true`):
     `https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/${website_images.storage_path}`
   - Do **not** merge, include, or fall back to default product catalogue images (`web_catalogue.image_url` / `category = 'product'`) inside the featured image array.
   - If `card_image_id` is `null` or inactive, return `null` / omit the image.
6. **Countdown Timer:**
   - Compute remaining time from `campaign.promo_end_at` (ISO-8601 UTC).
   - Hide timer if `promo_end_at` is `null` or already past.
7. **Empty State:**
   - If the response array is `[]`, hide the Featured Products section.

---

## 5. TypeScript Interfaces & Helper

```ts
export const WEBSITE_IMAGES_PUBLIC_BASE =
  "https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/";

export interface FeaturedCardImage {
  image_id: string;
  storage_path: string;
  alt_text: string | null;
  caption: string | null;
  link_url: string | null;
  width: number | null;
  height: number | null;
  device_variant: "all" | "desktop" | "mobile";
  is_active: boolean;
}

export interface FeaturedProductItem {
  item_id: string;
  display_order: number;
  original_price: number | null;
  promo_price: number | null;
  card_image_id: string | null;
  website_images: FeaturedCardImage | null;
}

export interface FeaturedProductCampaign {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
  updated_at: string;
  featured_product_items: FeaturedProductItem[];
}

export function getFeaturedPriceDisplay(
  item: Pick<FeaturedProductItem, "original_price" | "promo_price">,
  cataloguePrice: number
) {
  const activePrice =
    item.promo_price !== null && item.promo_price > 0
      ? Number(item.promo_price)
      : Number(cataloguePrice);

  const hasDiscount =
    item.original_price !== null &&
    item.promo_price !== null &&
    Number(item.original_price) > Number(item.promo_price);

  const oldPrice = hasDiscount ? Number(item.original_price) : null;
  const savingsAmount = hasDiscount && oldPrice !== null ? oldPrice - activePrice : 0;
  const discountPercent =
    hasDiscount && oldPrice && oldPrice > 0
      ? Math.round((savingsAmount / oldPrice) * 100)
      : 0;

  return {
    activePrice,
    oldPrice,
    hasDiscount,
    savingsAmount,
    discountPercent,
  };
}
```

---

## 6. Currency Formatting Convention

- Format prices as Sri Lankan Rupees: `Rs. 62,000.00` (or `Rs. 62,000` on compact promotional badges).
- Use `en-LK` / standard thousands grouping with comma separators.
