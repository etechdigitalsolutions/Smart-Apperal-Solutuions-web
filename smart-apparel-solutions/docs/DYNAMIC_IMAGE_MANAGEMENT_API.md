# Dynamic Image Management — API Specification
> Smart Apparel Solutions · v1.0 · 2026-11-28

---

## 1. Architecture Overview

All content images are stored in **Supabase Storage** (`website-images` bucket).  
Metadata (alt text, ordering, scheduling, entity associations) is stored in the **`website_images` PostgreSQL table**.  
The Next.js API layer (`/api/images`, `/api/upload`) is the **only** authorized entry point — the Supabase service role key never reaches the browser.

```
Browser / Admin UI
       │  multipart/form-data
       ▼
Next.js API Route (/api/images)
       │  service role key (server-only)
       ├──▶ Supabase Storage   ← stores binary
       └──▶ Supabase PostgREST ← stores metadata
```

---

## 2. Base URL

| Environment | Base URL |
|---|---|
| Development | `http://localhost:3000/api` |
| Production  | `https://<your-domain>/api` |

---

## 3. Authentication

| Endpoint group | Auth requirement |
|---|---|
| `GET /api/images` | None (public images) |
| `GET /api/images/[id]` | None (public images) |
| `POST /api/images` | Supabase session cookie — **staff** for all categories except `user_avatar`; **any authenticated user** for `user_avatar` |
| `PATCH /api/images/[id]` | Staff (admin) only |
| `PUT /api/images/[id]` | Staff (admin) only |
| `DELETE /api/images/[id]` | Staff (admin) only |
| `POST /api/upload` | Same as `POST /api/images` |

Admin identity is determined by `app_metadata.account_kind === "staff"` in the Supabase JWT.

---

## 4. Request & Response Standards

### Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### List Response
```json
{
  "success": true,
  "data": [ ... ],
  "page": 1,
  "perPage": 50,
  "total": 12
}
```

### Error Response
```json
{
  "success": false,
  "message": "Human-readable error description."
}
```

---

## 5. Image Categories (Enum)

| Value | Usage |
|---|---|
| `product` | Main product image |
| `product_gallery` | Additional gallery images |
| `product_thumbnail` | Small thumbnails |
| `promotional` | Promotional banners |
| `hero_banner` | Homepage hero banners |
| `category` | Category cover image |
| `subcategory` | Subcategory image |
| `brand` | Brand logo / promotional image |
| `user_avatar` | User profile picture |
| `blog` | Blog post cover |
| `homepage` | Homepage section images |
| `misc` | Catch-all |

---

## 6. Endpoints

### 6.1 List Images
```
GET /api/images
```
**Query Parameters:**
| Param | Type | Description |
|---|---|---|
| `category` | string | Filter by image category |
| `entity_type` | string | e.g. `product`, `category`, `user` |
| `entity_id` | string | Specific entity UUID/ID |
| `active` | boolean | `true` (default) = active only, `false` = all |
| `page` | integer | Page number (default 1) |
| `per_page` | integer | Results per page (default 50, max 100) |

**Success Response `200`:**
```json
{
  "success": true,
  "data": [
    {
      "image_id": "uuid",
      "public_url": "https://...supabase.co/storage/v1/object/public/website-images/products/...",
      "storage_path": "products/abc123/1234567890_photo.jpg",
      "category": "product",
      "entity_type": "product",
      "entity_id": "abc123",
      "alt_text": "Jack F5 Sewing Machine",
      "display_order": 0,
      "is_active": true,
      "created_at": "2026-11-28T12:00:00Z"
    }
  ],
  "page": 1,
  "perPage": 50,
  "total": 1
}
```

---

### 6.2 Get Single Image
```
GET /api/images/:id
```
**Success Response `200`:** Same shape as a single item from the list.  
**Error `404`:** `{ "success": false, "message": "Image not found." }`

---

### 6.3 Upload Image
```
POST /api/images
Content-Type: multipart/form-data
Authorization: (cookie session)
```
**Form Fields:**
| Field | Required | Description |
|---|---|---|
| `file` | ✅ | The image file (jpeg/png/webp/avif, max 5 MB) |
| `category` | ✅ | Image category enum |
| `entity_id` | No | ID of related entity |
| `entity_type` | No | Type of entity |
| `alt_text` | No | Accessibility text |
| `caption` | No | Display caption |
| `display_order` | No | Integer ordering (default 0) |
| `is_public` | No | `"true"` / `"false"` (default true) |
| `promo_start_at` | No | ISO 8601 — promotional start date |
| `promo_end_at` | No | ISO 8601 — promotional end date |

**Success Response `201`:**
```json
{
  "success": true,
  "data": {
    "image_id": "uuid",
    "public_url": "https://...",
    "storage_path": "promotions/1234567890_banner.jpg",
    "category": "promotional",
    "is_active": true
  }
}
```
**Validation Errors `422`:**
```json
{ "success": false, "message": "File is too large (6.2 MB). Maximum is 5 MB." }
```

---

### 6.4 Update Image Metadata
```
PATCH /api/images/:id
Content-Type: application/json
Authorization: staff session
```
**Allowed fields:** `alt_text`, `caption`, `display_order`, `is_active`, `is_public`, `promo_start_at`, `promo_end_at`, `entity_type`, `entity_id`, `category`

**Example Request:**
```json
{
  "is_active": false,
  "display_order": 2,
  "promo_start_at": "2026-12-01T00:00:00Z",
  "promo_end_at": "2026-12-31T23:59:59Z"
}
```

---

### 6.5 Replace Image File
```
PUT /api/images/:id
Content-Type: multipart/form-data
Authorization: staff session
```
Replaces the binary file, keeps the same `image_id`. Updates `storage_path`, `file_name`, `mime_type`, `file_size_bytes`.

---

### 6.6 Delete Image
```
DELETE /api/images/:id
Authorization: staff session
```
Deletes from Supabase Storage AND the database in one atomic operation.  
**Success `200`:** `{ "success": true, "message": "Image deleted." }`

---

### 6.7 Convenience: Promotional Banners
```
GET /api/images?category=promotional&active=true
GET /api/images?category=hero_banner&active=true
```
Returns only active, currently-scheduled promotional images, ordered by `display_order`.

---

### 6.8 Convenience: Product Images
```
GET /api/images?entity_type=product&entity_id=:productId
```

---

### 6.9 Convenience: Category Images
```
GET /api/images?entity_type=category&entity_id=:categoryId
```

---

### 6.10 Convenience: User Avatar
```
GET /api/images?category=user_avatar&entity_id=:userId
POST /api/images  { category: "user_avatar", entity_id: ":userId" }
```

---

## 7. Validation Rules

| Rule | Constraint |
|---|---|
| Allowed MIME types | `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif` |
| Max file size | 5 MB |
| `category` | Must be one of the 12 enum values |
| `promo_end_at` | Must be after `promo_start_at` if both provided |
| Non-staff users | May only upload `user_avatar` for their own `entity_id` |

---

## 8. Storage Folder Structure

```
website-images/
├── products/
│   ├── {entity_id}/
│   │   └── {timestamp}_{filename}
│   ├── gallery/
│   │   └── {entity_id}/
│   └── thumbnails/
│       └── {entity_id}/
├── promotions/
│   ├── {timestamp}_{filename}
│   └── hero/
├── categories/
│   ├── {entity_id}/
│   └── sub/{entity_id}/
├── brands/
├── avatars/
│   └── {user_id}/
├── blog/
├── homepage/
└── misc/
```
