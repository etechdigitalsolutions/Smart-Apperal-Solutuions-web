# eTech SmartStock & Smart Apparel Solutions — Dynamic Image Management API Documentation

**Audience:** Backend & Web Engineering Teams  
**Source of Truth:**
- `supabase/migrations/20261129000000_dynamic_image_management.sql`
- `src/app/lib/api/services/websiteImageService.ts`
- `src/app/components/ItemMasterManagement.tsx`
- `src/app/components/WebOperationsManagement.tsx`

---

## 1. Architecture & Trust Boundaries

Image management uses **Supabase Storage** for binary files and **`public.website_images`** for structured metadata, with **4 read-only SQL views** (`security_invoker = false`) serving public storefront queries.

| Caller / Role | Credential Used | Allowed Image Operations |
|---|---|---|
| **Public Website Visitor** | `SUPABASE_ANON_KEY` (no user JWT) | Read-only `SELECT` on `web_active_banners`, `web_category_images`, `web_categories`, `web_catalogue`, and active/scheduled rows in `website_images`. Public CDN reads from `website-images` bucket. Zero writes. |
| **Logged-in Customer** (`account_kind = 'customer'`) | Customer Supabase JWT (`@supabase/ssr` `HttpOnly` cookie) | Upload/replace/delete **own avatar** under `website-images/avatars/{auth.uid()}/...` (`category = 'user_avatar'`, `entity_type = 'user'`, `entity_id = auth_customer_id()`). Upload/read **own inquiry photos** under `inquiry-images/{auth.uid()}/...`. |
| **POS Admin / Staff** (`account_kind = 'staff'`) | Staff Supabase JWT (`Authorization: Bearer <staff_jwt>`) | Full CRUD on `public.website_images` and `storage.objects` in `website-images`, `product-images`, and `inquiry-images` (including inactive or future-scheduled banners). |

> **Security Rule:** `SUPABASE_SERVICE_ROLE_KEY` is **never** required in frontend or Next.js image routes. All permissions are enforced by PostgreSQL RLS and Storage policies using `public.auth_account_kind()` and `public.auth_customer_id()`.

---

## 2. Storage Buckets & Folder Conventions

| Bucket | Visibility | Max File Size | Allowed MIME Types |
|---|---|---|---|
| `website-images` | **Public** (CDN) | `5242880` bytes (5 MB) | `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif` |
| `inquiry-images` | **Private** (Signed URLs only) | `5242880` bytes (5 MB) | `image/jpeg`, `image/png`, `image/webp` |

### Storage Path & Filename Convention
All uploaded images are normalized to **WebP** (except animated GIFs under 5 MB) and named using a timestamp + sanitized slug (from item name or alt text):

| `category` (`image_category` enum) | `entity_type` | `entity_id` | Storage Path Format (`website-images`) |
|---|---|---|---|
| `product` | `'product'` | `item_id` (e.g. `'6'`) | `products/{item_id}/{timestamp}_{item-name-slug}.webp` |
| `product_gallery` | `'product'` | `item_id` | `products/{item_id}/{timestamp}_{item-name-slug}-gallery-{n}.webp` |
| `product_thumbnail` | `'product'` | `item_id` | `products/{item_id}/{timestamp}_{slug}.webp` |
| `hero_banner` | `'promotion'` | optional | `promotions/hero/{timestamp}_{alt-slug}.webp` |
| `promotional` | `'promotion'` | optional | `promotions/{timestamp}_{alt-slug}.webp` |
| `category` | `'category'` | `category_id` | `categories/{category_id}/{timestamp}_{slug}.webp` |
| `subcategory` | `'subcategory'` | `sub_category_id` | `categories/sub/{sub_category_id}/{timestamp}_{slug}.webp` |
| `brand` | `'brand'` | brand slug/ID | `brands/{timestamp}_{slug}.webp` |
| `user_avatar` | `'user'` | `website_customer_id` (UUID) | `avatars/{auth.uid()}/{timestamp}_{slug}.webp` |
| `blog` | `'blog'` | post slug/ID | `blog/{timestamp}_{slug}.webp` |
| `homepage` | `'homepage'` | section key | `homepage/{timestamp}_{slug}.webp` |
| `misc` | `null` | `null` | `misc/{timestamp}_{slug}.webp` |

### Public CDN URL Formula
```text
{SUPABASE_URL}/storage/v1/object/public/website-images/{storage_path}
```
Example:
```text
https://<project-ref>.supabase.co/storage/v1/object/public/website-images/products/6/1795943004186_worlden-wd-13-auto-t-shirt-bottom-hem-sewing-machine.webp
```

---

## 3. Client/Server Compression & Validation Rules

1. **Accepted Input:** Any `image/*` file (e.g., JPEG, PNG, WebP, AVIF, large camera photos).
2. **Automatic WebP Optimization (implemented in `websiteImageService.ts`):**
   - Max dimension: `1600px` for `hero_banner`, `promotional`, `homepage`; `1200px` for `product`, `category`, `brand`, etc.
   - Encoded to `image/webp` at quality `0.82` (stepping down to `0.72` → `0.62` → `0.50` if needed).
   - Final payload must be `1 <= file_size_bytes <= 5242880` (5 MB).
3. **Backend API Validation (if proxied through Next.js `/api/images` or `/api/upload`):**
   - Verify MIME type against the bucket allowlist (`jpeg`, `png`, `webp`, `avif`, `gif`).
   - Reject files `> 5 MB` with HTTP `422` / `400`.
   - Never trust client-supplied `storage_path` — always generate the path server-side from `auth.uid()` (for customers) or validated `category` + `entity_id` (for staff).

---

## 4. Database Schema (`public.website_images` & Views)

### Table: `public.website_images`

| Column | Type | Nullable | Default / Notes |
|---|---|---|---|
| `image_id` | `uuid` | NO | `gen_random_uuid()` (PK) |
| `bucket_name` | `text` | NO | `'website-images'` |
| `storage_path` | `text` | NO | Unique object path inside bucket |
| `file_name` | `text` | NO | Normalized filename (e.g. `item-name.webp`) |
| `mime_type` | `text` | NO | e.g. `image/webp` |
| `file_size_bytes` | `integer` | NO | `1 .. 5242880` |
| `width` | `integer` | YES | Natural pixel width (`> 0`) |
| `height` | `integer` | YES | Natural pixel height (`> 0`) |
| `category` | `public.image_category` | NO | Enum of 12 categories |
| `device_variant` | `text` | NO | `'all' \| 'desktop' \| 'mobile'` (default `'all'`) |
| `entity_type` | `text` | YES | `'product' \| 'category' \| 'subcategory' \| 'brand' \| 'user' \| 'promotion' \| 'blog' \| 'homepage' \| 'inquiry'` |
| `entity_id` | `text` | YES | `item_id`, `category_id`, or `website_customer_id` |
| `alt_text` | `text` | YES | Accessible alt text |
| `caption` | `text` | YES | Optional caption |
| `link_url` | `text` | YES | Optional click-through URL (e.g. `/products/6`) |
| `display_order` | `integer` | NO | `0` (ascending sort order) |
| `is_public` | `boolean` | NO | `true` |
| `is_active` | `boolean` | NO | `true` |
| `promo_start_at` | `timestamptz` | YES | Optional banner schedule start |
| `promo_end_at` | `timestamptz` | YES | Optional banner schedule end (`> promo_start_at`) |
| `uploaded_by_auth_id` | `uuid` | YES | `auth.users(id)` (`ON DELETE SET NULL`) |
| `created_at` | `timestamptz` | NO | `now()` |
| `updated_at` | `timestamptz` | NO | `now()` (auto-updated by trigger) |

### Public Storefront Views (`security_invoker = false`, `GRANT SELECT TO anon, authenticated`)

1. **`public.web_active_banners`** — Active, currently-scheduled `hero_banner` and `promotional` banners ordered by `display_order ASC, created_at DESC`.
2. **`public.web_category_images`** — Active `category` and `subcategory` images.
3. **`public.web_categories`** — Active categories (`category_id`, `category_name`, `description`, `image_path`).
4. **`public.web_catalogue`** — Active products with FIFO `batches.retail_price` (`price`), `available_qty`, primary `image_path`, and `gallery_paths` (`text[]`).

---

## 5. Retrieve (Read) API Endpoints

### 5.1 Get Active Storefront Banners (Public)
+ **Supabase PostgREST:** `GET /rest/v1/web_active_banners?select=*`
+ **Next.js API Wrapper (recommended):** `GET /api/promotions` (or `GET /api/images?category=hero_banner`)
+ **Headers:**
  ```http
  apikey: <SUPABASE_ANON_KEY>
  Authorization: Bearer <SUPABASE_ANON_KEY>
  ```
+ **Response (`200 OK`):**
  ```json
  [
    {
      "image_id": "2c8d1f3a-...",
      "bucket_name": "website-images",
      "storage_path": "promotions/hero/1795943004186_eid-sale-banner.webp",
      "category": "hero_banner",
      "device_variant": "desktop",
      "alt_text": "Industrial Sewing Machine Sale",
      "caption": "Up to 15% Off",
      "link_url": "/products?category=1",
      "display_order": 0,
      "promo_start_at": null,
      "promo_end_at": null,
      "created_at": "2026-11-29T09:03:24Z"
    }
  ]
  ```

### 5.2 Get Product Catalogue with Primary & Gallery Images (Public)
+ **Supabase PostgREST:** `GET /rest/v1/web_catalogue?select=item_id,item_code,name,description,unit,category_id,category_name,price,available_qty,image_url,image_path,gallery_paths`
+ **Image Resolution Fallback Chain:**
  1. `image_path` → `getPublicImageUrl(row.image_path)`
  2. `row.image_url` (legacy fallback)
  3. `/images/logo/smart-apperal-logo.png` (placeholder)
+ **Gallery:** Map `row.gallery_paths` (`string[]`) through `getPublicImageUrl(path)`.

### 5.3 Get Categories with Cover Images (Public)
+ **Supabase PostgREST:** `GET /rest/v1/web_categories?select=category_id,category_name,description,image_path`

### 5.4 Query Images by Filter (Public / Staff)
+ **Supabase PostgREST:** `GET /rest/v1/website_images?category=eq.brand&is_active=eq.true&order=display_order.asc`
+ **Recommended Next.js Route:** `GET /api/images?category=brand&entity_type=product&entity_id=6&page=1&per_page=50`
+ **Response (`200 OK`):**
  ```json
  {
    "flag": true,
    "data": [
      {
        "image_id": "8e12a...",
        "storage_path": "brands/1795943004186_worlden.webp",
        "public_url": "https://<project>.supabase.co/storage/v1/object/public/website-images/brands/1795943004186_worlden.webp",
        "category": "brand",
        "device_variant": "all",
        "entity_type": "brand",
        "entity_id": "worlden",
        "alt_text": "WORLDEN",
        "display_order": 0
      }
    ],
    "pagination": { "page": 1, "per_page": 50, "total": 1 }
  }
  ```

### 5.5 Get Private Inquiry Image Signed URL (Owner or Staff Only)
+ **Next.js / Backend Endpoint:** `GET /api/images/signed-url?path=<storage_path>`
+ **Auth:** Customer JWT (must own `{auth.uid()}/...` folder) or Staff JWT.
+ **Backend Call:** `supabase.storage.from('inquiry-images').createSignedUrl(path, 300)` (5-minute TTL).
+ **Response (`200 OK`):**
  ```json
  {
    "flag": true,
    "data": { "signed_url": "https://<project>.supabase.co/storage/v1/object/sign/inquiry-images/..." }
  }
  ```

---

## 6. Save, Replace & Delete API Flows

### 6.1 Upload & Save Image (`Staff` or `Customer Avatar/Inquiry`)
Upload is a **2-step atomic pattern with orphan cleanup**:

1. **Step 1 — Upload Binary to Storage:**
   `POST /storage/v1/object/website-images/{storage_path}`
   ```http
   apikey: <SUPABASE_ANON_KEY>
   Authorization: Bearer <USER_OR_STAFF_JWT>
   Content-Type: image/webp
   ```
2. **Step 2 — Insert Metadata Row:**
   `POST /rest/v1/website_images`
   ```json
   {
     "bucket_name": "website-images",
     "storage_path": "products/6/1795943004186_worlden-wd-13.webp",
     "file_name": "worlden-wd-13.webp",
     "mime_type": "image/webp",
     "file_size_bytes": 24023,
     "width": 1200,
     "height": 900,
     "category": "product",
     "device_variant": "all",
     "entity_type": "product",
     "entity_id": "6",
     "alt_text": "WORLDEN WD-13 Auto T-Shirt Bottom Hem Sewing Machine",
     "display_order": 0,
     "is_public": true,
     "is_active": true,
     "uploaded_by_auth_id": "<auth.uid()>"
   }
   ```
3. **Orphan Cleanup on Failure:**
   If Step 2 returns an error (`4xx`/`5xx`), immediately call:
   `DELETE /storage/v1/object/website-images` with `{ "prefixes": ["{storage_path}"] }`.

### 6.2 Update Image Metadata (Staff Only)
+ **Endpoint:** `PATCH /rest/v1/website_images?image_id=eq.{image_id}`
+ **Auth:** Staff JWT (`account_kind = 'staff'`).
+ **Allowed Fields:** `alt_text`, `caption`, `link_url`, `display_order`, `device_variant`, `is_active`, `promo_start_at`, `promo_end_at`.

### 6.3 Replace Image Binary (Staff Only)
1. Upload new WebP binary to new `storage_path`.
2. `PATCH /rest/v1/website_images?image_id=eq.{image_id}` with new `storage_path`, `file_name`, `mime_type`, `file_size_bytes`, `width`, `height`.
3. Remove the **previous** `storage_path` from `website-images` bucket.

### 6.4 Delete Image (Staff or Customer Own Avatar)
1. `DELETE /rest/v1/website_images?image_id=eq.{image_id}`
2. Remove `storage_path` from `website-images` bucket.

---

## 7. Error Codes & Status Reference

| HTTP Status | Cause |
|---|---|
| `400` / `422` | Invalid MIME type, file > 5 MB, or `promo_end_at <= promo_start_at`. |
| `401` | Missing or expired JWT when attempting an upload, update, or private signed URL request. |
| `403` | RLS / Storage policy violation (e.g. `anon` trying to upload, or Customer A trying to upload a banner or overwrite Customer B's avatar). |
| `404` | `image_id` or Storage object not found. |
| `409` | Duplicate `storage_path` (`unique` constraint). |

---

## 8. Verification Checklist for Backend & Web QA

1. **Public Read (`anon`):** `GET /rest/v1/web_active_banners` and `GET /rest/v1/web_catalogue` return `200 OK` with `image_path` / `gallery_paths`.
2. **Anon Write Block:** `POST /storage/v1/object/website-images/...` or `POST /rest/v1/website_images` with only `ANON_KEY` returns `401` / `403`.
3. **Customer Avatar Isolation:** Customer A can upload to `avatars/{A_uid}/...`, but fails with `403` if targeting `avatars/{B_uid}/...` or `products/...`.
4. **Staff Upload & Scheduling:** Staff uploads a banner with future `promo_start_at`; `web_active_banners` hides it until `promo_start_at`, shows it during the window, and hides it after `promo_end_at`.
5. **Orphan Prevention:** Deleting or replacing an image removes the old binary from Supabase Storage.
