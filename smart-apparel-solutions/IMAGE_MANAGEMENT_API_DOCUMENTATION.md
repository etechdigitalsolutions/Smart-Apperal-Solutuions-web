# Image Management API Reference

This reference describes the image-related API contracts implemented by the Smart Apparel Solutions Next.js application. It covers shared public website images, customer profile avatars, private service-inquiry attachments, promotion/banner reads, storage behavior, and the frontend image helpers.

> **Source of truth:** the current route handlers, shared storage/client services, types, and Supabase migrations listed under [Implementation references](#implementation-references). Older image documents or external backend examples may describe different behavior; endpoint behavior below follows this repository's current code.

## 1. Image systems at a glance

The application has two separate image-storage flows:

| Flow | Bucket | Visibility | Metadata | Main use |
|---|---|---|---|---|
| Managed website images | `website-images` | Public object URLs; metadata access is subject to database row-level security | `public.website_images` | Products, categories, brands, promotions, homepage content, blog images, and avatars |
| Inquiry attachments | `inquiry-images` | Private; retrieved using short-lived signed URLs | `public.inquiry_images`, linked to `public.inquiries` | Customer service and repair inquiry photos |

Managed-image upload writes the binary to Supabase Storage and then creates a metadata record. Inquiry upload writes private binaries and their metadata as part of `POST /api/inquiries`. The application uses the caller's Supabase JWT with the anon API key; image routes do not use a service-role key.

## 2. Authentication and permissions

The API reads the Supabase session from the application's server-side auth client. Staff is identified by the JWT claim `app_metadata.account_kind === "staff"`. Customer avatar upload also resolves the authenticated user to the website customer account.

| Operation | Anonymous visitor | Authenticated customer | Staff |
|---|---|---|---|
| List managed images with default filters | Active, public rows permitted by RLS | Same public rows plus rows permitted by owner policies | Public rows; can request `active=false` to include inactive/non-public rows |
| Read one managed image | Only rows permitted by public RLS | Rows permitted by public/owner RLS | Rows permitted by staff RLS |
| Upload managed image | No | Own `user_avatar` only | All supported categories |
| Update managed-image metadata | No | No | Yes, whitelisted metadata only |
| Replace managed-image binary | No | Own avatar only | Any accessible image |
| Delete managed image | No | Own avatar only | Any accessible image |
| Upload inquiry attachments | No | Own inquiry, via inquiry submission | Not supported through the customer submission flow |
| Read inquiry attachments | No | Own inquiry only | Staff access |
| Request inquiry signed URL | No | Only a path in own auth-user folder | Staff access |

`GET /api/images/[id]` is a public-read route, not a bypass around RLS: an image that cannot be read with the caller's token (or anon key for an anonymous request) is reported as not found. Storage policies and database RLS remain the authorization boundary.

## 3. Managed image contract

### 3.1 Categories and associations

The accepted `category` values are:

`product`, `product_gallery`, `product_thumbnail`, `promotional`, `hero_banner`, `category`, `subcategory`, `brand`, `user_avatar`, `blog`, `homepage`, `misc`.

Default/required association types used by the upload route:

| Category | Required `entity_type` | `entity_id` required by route |
|---|---|---|
| `product`, `product_gallery`, `product_thumbnail` | `product` | Yes |
| `category` | `category` | Yes |
| `subcategory` | `subcategory` | Yes |
| `brand` | `brand` | No |
| `hero_banner`, `promotional` | `promotion` | No |
| `user_avatar` | `user` | Customer's own customer ID is assigned by the server |
| `blog` | `blog` | Yes |
| `homepage` | `homepage` | Yes |
| `misc` | None | No |

Other recognized entity types accepted by the route are `product`, `category`, `subcategory`, `brand`, `user`, `promotion`, `blog`, `homepage`, and `inquiry`. If a category has a required entity type, a different supplied type is rejected. For customer avatar uploads, the server overrides the association with the caller's customer ID and `user`.

### 3.2 Managed image record

Responses contain an `ImageRecord` with the following fields:

| Field | Type | Notes |
|---|---|---|
| `image_id` | string | Record identifier |
| `bucket_name` | string | Normally `website-images` |
| `storage_path` | string | Object path inside the bucket |
| `file_name` | string | Stored object filename |
| `mime_type` | string | Stored media type |
| `file_size_bytes` | number | Uploaded file size in bytes |
| `width`, `height` | number or `null` | Pixel dimensions when supplied |
| `category` | `ImageCategory` | One of the values above |
| `device_variant` | `all`, `desktop`, or `mobile` | Defaults to `all` |
| `entity_type`, `entity_id` | string or `null` | Optional association |
| `alt_text`, `caption`, `link_url` | string or `null` | Accessible/display/link metadata |
| `display_order` | number | Non-negative integer; defaults to `0` |
| `is_public`, `is_active` | boolean | Upload defaults to `true` for both |
| `promo_start_at`, `promo_end_at` | string or `null` | Optional schedule timestamps |
| `uploaded_by_auth_id` | string or `null` | Auth user ID |
| `created_at`, `updated_at` | string | ISO timestamps |
| `public_url` | string, optional | Derived from bucket + storage path; not a stored database column |

### 3.3 File processing and storage paths

- Server-accepted managed-image MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`.
- Size must be between 1 byte and 5 MiB (5,242,880 bytes).
- Browser upload helper rejects non-image/empty input, decodes the image, and normally re-encodes to WebP. The maximum longest edge is 1,600 pixels for `hero_banner`, `promotional`, and `homepage`; otherwise 1,200 pixels. It tries WebP quality levels 0.82, 0.72, 0.62, then 0.50 until the result is within the limit.
- Animated GIFs are retained without re-encoding if no larger than 5 MiB. A sufficiently small, full-size WebP is also retained.
- Direct API callers must send one of the server-accepted MIME types and meet the size limit; browser optimization is not an API guarantee.
- Server-generated paths use category-specific prefixes: `products/{entityId}/`, `promotions/hero/`, `promotions/`, `categories/{entityId}/`, `categories/sub/{entityId}/`, `brands/`, `avatars/{authUserId}/`, `blog/`, `homepage/`, or `misc/`. Names include a timestamp and normalized slug; the extension is `.gif` for GIF and `.webp` otherwise.
- Public URL format: `{Supabase URL}/storage/v1/object/public/website-images/{encoded storage_path}`.

## 4. Managed image endpoints

Application API base: same-origin `/api`. The application does not define an image API version prefix.

### 4.1 `GET /api/images` — list/filter images

**Authentication:** optional. `active=false` requires staff.

| Query parameter | Meaning |
|---|---|
| `category` | Exact category filter |
| `entity_type` | Exact entity-type filter |
| `entity_id` | Exact entity-ID filter |
| `active` | Omit or any value other than the literal `false`: return active and public rows. `false`: staff-only, no active/public query filter |
| `page` | Page number; defaults to 1 and is clamped to at least 1 |
| `per_page` | Page size; defaults to 50 and is clamped from 1 through 100 |

Rows are ordered by `display_order` ascending, then `created_at` descending. Pagination uses offset/limit. The JSON result has `flag: true`, `success: true`, `data: ImageRecord[]`, and `pagination: { page, per_page, total }`. It also includes compatibility aliases `page`, `perPage`, and `total` at the top level. `public_url` is added to each returned record.

Errors: `403` if a non-staff caller requests `active=false`; `503` if Supabase is not configured or the route cannot reach Supabase; upstream query errors preserve the upstream status.

### 4.2 `GET /api/images/[id]` — read one image

**Authentication:** optional; database visibility still applies.

Success `200`: `{ "flag": true, "success": true, "data": ImageRecord }`.

Errors: `404` when no visible record is found; `503` when Supabase is not configured; other lookup failures use the Supabase response status or `500`.

### 4.3 `POST /api/images` — upload a managed image

`POST /api/upload` is an alias that exports this same handler.

**Authentication:** staff for all categories except `user_avatar`; an authenticated customer may upload their own `user_avatar`.

**Content-Type:** `multipart/form-data`. Do not manually set a multipart boundary.

| Form field | Required | Behavior |
|---|---:|---|
| `file` | Yes | Image file, accepted MIME and 1 byte–5 MiB |
| `category` | Yes | One of the managed category values |
| `entity_type` | No | Must be recognized and compatible with the category |
| `entity_id` | Conditional | Required for product/product_gallery/product_thumbnail/category/subcategory/blog/homepage |
| `alt_text` | No | Used as accessible text and path slug; filename is fallback for path naming |
| `caption` | No | Optional display caption |
| `link_url` | No | Optional click-through URL |
| `device_variant` | No | `all`, `desktop`, or `mobile`; defaults to `all` |
| `display_order` | No | Non-negative integer; defaults to `0` |
| `is_public` | No | Only the literal string `"false"` disables public visibility |
| `promo_start_at` | No | Parseable date string or empty |
| `promo_end_at` | No | Parseable date string or empty; must be later than start when both are supplied |
| `width`, `height` | No | Positive integer pixel dimensions, if supplied |

Success `201`: `{ "flag": true, "success": true, "data": ImageRecord }`.

The route uploads the binary before inserting the `website_images` record. If the metadata insert fails, it attempts to remove the newly uploaded object. If that cleanup also fails, the error message reports both failures. The `is_active` field is set to `true`; it is not an upload form field.

Errors: `400` malformed multipart body or missing/invalid required input; `401` no authenticated session; `403` wrong role/category; `422` invalid category, association, format/size, device variant, display order, dimensions, or promotion dates; `503` Supabase unavailable/configuration missing; Supabase upload/insert errors return the upstream status when available, otherwise `500`.

### 4.4 `PATCH /api/images/[id]` — update metadata

**Authentication:** staff only. **Content-Type:** `application/json`.

Allowed properties only:

| Property | Accepted value |
|---|---|
| `alt_text`, `caption`, `link_url` | string or `null` |
| `display_order` | non-negative safe integer |
| `device_variant` | `all`, `desktop`, or `mobile` |
| `is_active` | boolean |
| `promo_start_at`, `promo_end_at` | parseable date string or `null` |

Any other key is rejected. If both resulting promotion timestamps are present, end must be later than start. Metadata fields such as `category`, `entity_id`, `entity_type`, `is_public`, and storage properties cannot be changed through this endpoint.

Success `200`: `{ "flag": true, "success": true, "data": ImageRecord }`.

Errors: `401` unauthenticated; `403` non-staff; `404` missing image; `400` invalid JSON or disallowed field; `422` invalid property/date combination; Supabase errors preserve the upstream status where available.

### 4.5 `PUT /api/images/[id]` — replace binary

**Authentication:** staff or owner of an avatar. **Content-Type:** `multipart/form-data`.

Form fields: required `file`; optional positive integer `width` and `height`. The existing image category and entity association are retained. The API validates the MIME type and file size, stores a new object, updates the existing record (same `image_id`), and then attempts to delete the old object.

Success `200`: `{ "flag": true, "success": true, "data": ImageRecord }`. If the image record was updated but deletion of the old storage object failed, the response remains successful and includes a `warning` string.

Errors: `401` unauthenticated; `403` not staff/owner; `404` missing record; `400` malformed multipart or absent file; `422` invalid file; upstream storage/metadata errors preserve status where available. If metadata update fails after the new upload, the route attempts to remove that new object; a cleanup failure is included in a `500` error.

### 4.6 `DELETE /api/images/[id]` — delete managed image

**Authentication:** staff or owner of an avatar.

The route deletes the metadata record first and then deletes the object. If storage deletion fails, the response reports that metadata has already been deleted; this operation is not atomic.

Success `200`: `{ "flag": true, "success": true, "data": { "deleted": true }, "message": "Image deleted." }`.

Errors: `401` unauthenticated; `403` caller is neither staff nor the owner of the avatar; `404` missing record; storage/database errors return the relevant status when available.

## 5. Private inquiry-image API

Inquiry attachments are not managed-image records and are not stored in `website-images`. They use the private `inquiry-images` bucket and are associated with inquiry metadata.

### 5.1 `POST /api/inquiries` — submit inquiry with images

**Authentication:** verified customer account required. The request origin is checked when an `Origin` header is supplied.

For regular inquiry submissions, send `multipart/form-data` with inquiry fields and zero or more repeated `images` fields. The route allows up to 5 images, each 1 byte–5 MiB, MIME types `image/jpeg`, `image/png`, or `image/webp`; the total request limit is 27 MiB when `Content-Length` is available. The Mahamu workshop JSON submission does not accept image fields.

Each attachment is SHA-256 fingerprinted and stored at `{authUserId}/{sanitizedInquiryReference}/{hash}.{jpg|png|webp}`. Re-submitting the same image for the same inquiry reuses the existing path rather than inserting another attachment. The route inserts `inquiry_images` metadata after object upload and attempts compensating cleanup if a storage/metadata step fails. A failed attachment submission can leave the inquiry details intact; the API returns `502` and instructs the customer to retry attaching the images.

On success, the response is `{ "success": true, "data": inquiry }`; `data.inquiry_images` contains attachment metadata such as `storage_path`, `mime_type`, and `size_bytes`. New inquiries return `201`; a submission that matches an existing inquiry reference returns `200`.

Other image-relevant errors include `400` invalid attachment/file count/type/size or invalid form; `401` not signed in; `403` not a verified customer or rejected origin; `413` total request too large; `502` upstream persistence/upload/confirmation error; `503` Supabase not configured.

### 5.2 `GET /api/images/signed-url?path=...` — obtain a private attachment URL

**Authentication:** customer or staff session required.

`path` must be a non-empty relative path with no leading slash, backslash, empty path segment, `.` segment, or `..` segment. A customer may request only a path whose first segment is that caller's auth user ID; staff may request any permitted path. The endpoint asks Supabase Storage to issue a signed URL with a 300-second expiry.

Success `200`: `{ "flag": true, "success": true, "data": { "signed_url": "..." } }`.

Errors: `400` invalid path; `401` no valid session; `403` customer path does not belong to caller; `500` signing/storage error; `503` Supabase not configured.

The browser inquiry attachment UI requests signed URLs only when the attachment disclosure is opened. Do not persist these URLs as permanent image URLs.

### 5.3 Inquiry reads

`GET /api/inquiries` requires a customer or staff session and returns inquiry records with nested `inquiry_images` metadata. It does not expose a public image URL. The client must use `GET /api/images/signed-url` for each `storage_path`. Customer/staff row and object access is additionally restricted by Supabase RLS and Storage policies.

## 6. Promotion and banner read API

### `GET /api/promotions`

Public endpoint returning active, public, currently scheduled `hero_banner` and `promotional` image records via the `web_active_banners` Supabase view.

Success `200`:

```json
{
  "flag": true,
  "success": true,
  "data": [
    {
      "id": "hero_banner:campaign-id",
      "name": "Promotion caption",
      "desktop": "https://.../website-images/promotions/hero/...",
      "mobile": "https://.../website-images/promotions/hero/...",
      "alt": "Promotion alt text",
      "href": "/products",
      "category": "hero_banner",
      "display_order": 0
    }
  ]
}
```

The route groups records by category plus campaign/entity/image ID. It chooses the desktop variant, then mobile, then the first record as the primary metadata source. A variant marked `all` is used as the fallback for both desktop and mobile. The API uses `caption`, then `alt_text`, then `"Promotion"` for `name`; `alt_text`, then caption, then `"Promotion"` for `alt`. Failed/malformed Supabase reads return `502`; missing Supabase configuration returns `503`.

## 7. Image-consuming APIs and display behavior

These are not image upload/manage endpoints, but their responses or pages include image paths/URLs:

| API / feature | Image behavior |
|---|---|
| `GET /api/categories` | Resolves category image path through the public URL helper, then legacy URL, then the logo fallback |
| Product catalogue/product APIs | `lib/catalog-product.ts` normalizes product primary/gallery image paths and legacy image URLs through the same URL resolver |
| Homepage and blog pages | Use `GET /api/images` filtered by categories such as `homepage`, `brand`, or `blog` |
| Product pages, cart, checkout, wishlist, and admin product views | Render product image URLs through `ManagedImage` |
| Profile/account UI | Loads and manages the signed-in user's `user_avatar` record |
| Admin banners and entity-image manager | Uses list/upload/replace/metadata update/delete endpoints |

`getPublicImageUrl` accepts already absolute `http`, `https`, `data`, or `blob` URLs and root-relative paths without rewriting. Otherwise it constructs the public Supabase Storage URL. `resolveImageUrl` prefers a managed storage path, then a legacy URL, then `/images/logo/smart-apperal-logo.png`. `ManagedImage` also switches to that logo if image loading fails. Public website-image URLs are rendered unoptimized by Next Image; GIF, SVG, data, and blob images are likewise set unoptimized.

## 8. Client service behavior

`services/imageService.ts` is the browser-facing managed-image client:

- `listImages(filters)` maps camelCase options to the list endpoint query. Active/default lists are cached for 30 seconds and identical in-flight requests are coalesced. `active: false` is not cached.
- `fetchPromotions()` similarly caches `/api/promotions` for 30 seconds.
- `uploadImage(file, options)` optimizes the file in the browser, posts multipart form data, and invalidates list/promotion caches after success.
- `getImageRecord`, `replaceImage`, `updateImage`, and `deleteImage` call the corresponding ID route and invalidate caches after successful mutation. `replaceImage` first fetches the existing record to choose its category's optimization limit.
- Client methods throw `Error` when the response is not successful or lacks the expected data. API success bodies include both `flag` and `success`; the client checks `success`.

`services/inquiryService.ts` submits inquiry photos as repeated multipart `images` fields and loads private URLs through the signed-URL API.

## 9. Storage and database policies

| Bucket | Public | MIME types | Limit |
|---|---:|---|---:|
| `website-images` | Yes | JPEG, PNG, WebP, AVIF, GIF | 5 MiB |
| `inquiry-images` | No | JPEG, PNG, WebP | 5 MiB per object |

The `website_images` table contains the managed-image metadata represented by `ImageRecord`. Public queries are filtered to active/public records by the route and RLS. Staff policies permit full staff management; customer policies scope avatar metadata to the caller's auth ID and customer ID. Storage object policies permit public reads of `website-images`, staff management, and customers to manage only their own avatar folder.

Inquiry metadata RLS is scoped through parent inquiry ownership, with staff access. Private inquiry Storage policies restrict customers to their own auth-user folder and allow staff access. The signed URL route adds path validation and an owner-prefix check before requesting a five-minute signature.

Do not treat a public storage URL as private merely because a database row is inactive or non-public. Bucket objects in `website-images` are publicly readable; `is_public` controls metadata/query visibility, not URL-level access control.

## 10. Error envelope and operational notes

Most managed-image and signed-URL errors use:

```json
{ "flag": false, "success": false, "message": "Human-readable error." }
```

Inquiry route errors use `{ "success": false, "message": "..." }` (no `flag`). Promotion route errors also include an empty `data` array. Use the individual endpoint sections for status codes; statuses include `400`, `401`, `403`, `404`, `413`, `422`, `500`, `502`, and `503`.

There is no image-specific retry, timeout, circuit-breaker, or OpenAPI contract implemented in this repository. Supabase errors are surfaced by the route where possible; uploads/replacements/deletes have explicit compensating cleanup attempts but are not transactional across database and object storage.

## 11. Main request flows

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
~~~mermaid
sequenceDiagram
    participant Browser as "Staff or Customer Browser"
    participant App as "Next.js Image API"
    participant Auth as "Supabase Auth"
    participant Storage as "Supabase Storage"
    participant Records as "Supabase PostgREST"

    Browser->>App: POST /api/images multipart file and metadata
    App->>Auth: Resolve session, user and role
    Auth-->>App: User and access token
    App->>Storage: Store object in website-images
    Storage-->>App: Object upload result
    App->>Records: Insert website_images metadata
    alt Metadata insert succeeds
        Records-->>App: ImageRecord
        App-->>Browser: 201 ImageRecord with public_url
    else Metadata insert fails
        Records-->>App: Database error
        App->>Storage: Delete newly uploaded object
        Storage-->>App: Cleanup result
        App-->>Browser: Error response
    end
    Browser->>App: POST /api/inquiries with attachment files
    App->>Auth: Verify customer session
    Auth-->>App: Customer identity and access token
    App->>Storage: Upload private inquiry image
    Storage-->>App: Private object path
    App->>Records: Insert inquiry_images metadata
    Records-->>App: Attachment record
    Browser->>App: GET /api/images/signed-url with path
    App->>Auth: Verify owner or staff access
    Auth-->>App: Authorized identity
    App->>Storage: Create signed URL for 300 seconds
    Storage-->>App: Signed URL
    App-->>Browser: 200 signed_url
~~~

## 12. Implementation references

- Routes: `app/api/images/route.ts`, `app/api/images/[id]/route.ts`, `app/api/images/signed-url/route.ts`, `app/api/upload/route.ts`, `app/api/promotions/route.ts`, `app/api/inquiries/route.ts`
- Client and storage helpers: `services/imageService.ts`, `services/inquiryService.ts`, `lib/supabase-storage.ts`, `lib/image-url.ts`
- Types and UI: `types/images.ts`, `components/admin/ImageUploader.tsx`, `components/admin/EntityImageManager.tsx`, `components/ui/ManagedImage.tsx`, `components/inquiries/InquiryAttachments.tsx`
- Database/storage migrations: `supabase/migrations/20261128000000_dynamic_image_management.sql`, `supabase/migrations/20261129000000_dynamic_image_management.sql`, `supabase/migrations/20261208215500_service_repair_inquiries.sql`
- Setup context: `docs/SUPABASE_STORAGE_SETUP.md`
