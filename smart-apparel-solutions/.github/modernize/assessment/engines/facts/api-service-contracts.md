# API & Service Communication Contracts

This document covers the featured-products campaign API exposed by the Next.js application. It has three same-origin HTTP operations, backed by Supabase Auth and PostgREST; the public storefront reads the active scheduled campaign while staff can manage the latest campaign and its product order.

## Service Catalog

| Service | Port | Category | Purpose |
|---|---:|---|---|
| Smart Apparel Solutions web application | Deployment-defined | API Layer | Next.js application serves the storefront, staff UI, and `/api/featured-products`. |
| Supabase | Hosted service | Infrastructure | Authenticates staff and persists campaign/item records; PostgREST supplies catalogue products. |

The app and Supabase are separate runtime services. No additional feature-specific deployable service or fixed port was found.

## API Endpoints Inventory

All operations use the same-origin path `/api/featured-products`. Successful operations return HTTP 200 and JSON with `success: true`.

| Service | Method | Path | Request Type | Response Type |
|---|---|---|---|---|
| Next.js featured-products route | GET | `/api/featured-products` | No body. Optional authenticated staff session cookie changes the campaign visibility. | `{ success, data: { campaign, products, configured } }`; `campaign` may be `null`; product entries use the shared `Product` shape. |
| Next.js featured-products route | PUT | `/api/featured-products` | JSON body described below. Staff session required. Replaces campaign schedule and the complete ordered item selection. | `{ success, data: { campaign, products } }`. |
| Next.js featured-products route | PATCH | `/api/featured-products` | JSON body `{ "is_published": boolean }`. Staff session required. Changes publication state only. | `{ success, data: { campaign } }`. |

### GET behavior

- Anonymous and non-staff callers receive only a published campaign whose schedule is currently visible under the database row-level security policies. If none is visible, the response is still `200` with `campaign: null` and `products: []`.
- A staff caller receives the latest-updated campaign, including an unpublished draft or a campaign outside its scheduled window.
- When a campaign exists, its associated product IDs are read in `display_order` ascending, with `item_id` as a tie-breaker. At most the first 12 selections are hydrated from the `web_catalogue` view. Selections with no matching catalogue row are omitted from `products`.
- `configured` reports whether the campaign tables and their required read permissions are available. If migrations or permissions are missing, GET returns a success-shaped empty response with `configured: false` and a user-facing `message`; this is distinct from an ordinary empty campaign.
- If Supabase environment configuration is absent, GET returns `503` and `{ "success": false, "message": "Supabase is not configured." }`.

### PUT request contract

```json
{
  "item_ids": ["ITEM-001", "ITEM-002"],
  "promo_start_at": "2026-12-29T03:30:00.000Z",
  "promo_end_at": "2027-01-05T03:30:00.000Z",
  "publish": true
}
```

| Field | Type | Required | Behavior |
|---|---|---:|---|
| `item_ids` | string array | No | Selection in display order. Duplicate values and empty strings are removed; the list is capped at 12. A missing/non-array value is treated as an empty list. |
| `promo_start_at` | ISO-8601-compatible string or `null` | No | Empty/non-string values become `null`. Invalid date strings return `422`. |
| `promo_end_at` | ISO-8601-compatible string or `null` | No | Empty/non-string values become `null`. Invalid date strings return `422`. Must be later than the start when both are supplied. |
| `publish` | boolean | No | Only the literal `true` publishes; other values are treated as `false`. Publishing requires both dates and at least one selected product. |

The current staff UI converts its `datetime-local` inputs from `Asia/Colombo` to UTC ISO timestamps before submitting. `title` and `subtitle` are not caller-controlled: the API saves the fixed values “Featured Products” and “Discover exclusive deals and special prices on selected products.” If a campaign exists, PUT updates the latest-updated campaign; otherwise it creates one.

PUT replaces all existing item rows for that campaign and inserts the submitted IDs with zero-based `display_order`. It returns the hydrated product list and saved campaign. The delete-and-insert replacement is not transactional: if insertion fails after deletion, the campaign may be left without its former selections.

### PATCH request contract

```json
{ "is_published": false }
```

`is_published` must be a boolean. Publishing requires an existing campaign, non-null start and end dates, and at least one selected item. Unpublishing only changes publication state. PATCH returns the updated campaign but does not return products.

### Error responses

Errors use `{ "success": false, "message": "..." }` unless noted in the GET configuration case above.

| HTTP status | Conditions |
|---:|---|
| 400 | Invalid JSON, absent/invalid PATCH field, or other request/state error using the route's default error status. |
| 403 | Caller is not authenticated as staff for PUT/PATCH (`"Staff access required."`). |
| 404 | PATCH targets publication state but no campaign exists. |
| 422 | Invalid campaign dates, end not later than start, publish without both dates, or publish without selections. |
| 502 | Supabase or catalogue read/write failure not handled as a known GET configuration issue. |
| 503 | Supabase URL/key configuration is missing. |

The route does not define API versioning, pagination, a dedicated delete operation, or an endpoint for editing an individual item. Error details may include upstream diagnostics for staff mutations outside production; unexpected upstream errors are logged server-side.

## Management & Observability Endpoints

| Service | Endpoint | Custom Metrics |
|---|---|---|
| Next.js application | None specific to featured products | No feature-specific metrics or management endpoint found. |
| Supabase | Hosted platform endpoints used internally by the route | Not exposed as a custom app metric by this feature. |

The staff UI is at `/admin/featured-products`; it is a web page, not an API endpoint. It fetches the catalogue through the existing products API and loads/saves campaigns through `/api/featured-products`.

## DTOs & Contracts

- `Campaign` is the route's response model: `campaign_id`, `title`, `subtitle`, `promo_start_at`, `promo_end_at`, and `is_published`. Timestamps are nullable ISO date-time strings. These fields are persisted in `featured_product_campaigns`.
- `ItemRow` is the route's internal selection model: `campaign_id`, `item_id`, and `display_order`. The item table references a catalogue item by ID rather than storing a product copy.
- PUT and PATCH accept JSON objects; they do not have separately exported request DTO classes. The request contracts and accepted-field behavior are specified above.
- `Product` is the shared response model (`types/index.ts`), hydrated from `web_catalogue` and normalized by `mapProduct` (`lib/catalog-product.ts`). Its response fields include `id`, `name`, `slug`, `description`, `price`, optional `comparePrice`, `images`, `category`, `condition`, `tags`, `brand`, `modelCode`, `badges`, `specs`, `stockStatus`, `stock`, `sku`, and `createdAt`. The normalizer supplies defaults for missing source values; these products are not a feature-specific immutable DTO.
- No OpenAPI/Swagger, protobuf, or GraphQL contract for featured products was found. JSON is parsed and returned by the Next.js route; Supabase PostgREST is used for persistence and reads.
- The database tables are `featured_product_campaigns` and `featured_product_items`. Campaign IDs are generated UUIDs; each campaign/item pair is unique, deleting a campaign cascades to its items, and item order must be non-negative. Campaign updates refresh `updated_at`; a partial unique index permits at most one row with `is_published = true`.
- Database setup is defined by `supabase/migrations/20261227000000_featured_products.sql`, followed by the RLS/grant updates in `supabase/migrations/20261227000100_fix_featured_products_rls.sql` and `supabase/migrations/20261227000200_featured_products_public_access.sql`. Apply the migrations and allow PostgREST to reload its schema before expecting GET to report `configured: true`.

## Communication Patterns

- **Storefront read:** browser calls the Next.js GET route without requiring a signed-in user. The route reads the visible campaign and selected IDs from Supabase, then fetches matching records from the `web_catalogue` view and maps them to `Product` values.
- **Staff read/write:** the route calls Supabase Auth `getUser()` and `getSession()` using request cookies. Mutations require a valid session token and `user.app_metadata.account_kind === "staff"`; the access token is passed to Supabase PostgREST for staff-authorized access. Customers and anonymous callers cannot PUT or PATCH.
- **Publication and schedule enforcement:** RLS policies allow public reads only for published campaigns and their items whose start is null or has passed and whose end is null or is not yet passed. The application PUT/PATCH requires both dates to publish. Staff can read/manage drafts through staff-scoped access. The admin interface presents and converts its schedule in `Asia/Colombo`; the API accepts date strings and stores timestamp values.
- **Selection management:** PUT saves the campaign and then deletes/reinserts its selections in separate upstream requests. This is not a transaction and can partially complete. PATCH modifies only `is_published`. The database uniqueness constraint may reject publication if another campaign row is still published; the API does not automatically unpublish another campaign.
- **Resilience:** no retry, circuit breaker, or explicit timeout policy is implemented in this feature route. Unexpected upstream errors become 502 responses; missing campaign schema or RLS permissions on GET instead produces the documented `configured: false` empty response.
- **Transport/security:** application API requests are same-origin in the included clients and use the session cookie for staff operations. The feature code does not configure TLS, API-level role policies beyond the staff claim, or a separate authorization framework. Public GET intentionally exposes only rows permitted by the Supabase RLS policies. Deployment must provide HTTPS where required.
- **Schedule versus banner display:** the API's public campaign visibility is schedule-filtered by Supabase RLS. The storefront also uses campaign timestamps in its featured-deals banner to show upcoming/expired countdown/status text. Products are rendered in the homepage carousel only when returned by the API.

## Service Technology Matrix

| Service | Web | Data Access | Discovery | Gateway | Actuator | Cache | Metrics |
|---|---|---|---|---|---|---|---|
| Smart Apparel Solutions web application | Next.js route handlers and React UI | Supabase PostgREST | None feature-specific | Same-origin API façade; no separate gateway | None found | Route fetches use `no-store` | None feature-specific |
| Supabase | Hosted Auth and PostgREST | Campaign tables and `web_catalogue` view | Hosted endpoint configured by application | None | Platform-managed | Not configured by this feature | Not configured by this feature |

## Service Communication Sequence

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
~~~mermaid
sequenceDiagram
    participant Client as "Storefront or Staff Browser"
    participant API as "Next.js Featured Products API"
    participant Auth as "Supabase Auth"
    participant Campaigns as "Supabase Campaign Tables"
    participant Catalogue as "Supabase Catalogue View"

    Client->>API: GET /api/featured-products
    opt Staff session cookie is present
        API->>Auth: Validate user and session
        Auth-->>API: User claims and access token
    end
    alt Staff request
        API->>Campaigns: Read latest campaign and ordered items with staff token
        Campaigns-->>API: Campaign and item IDs
    else Public request
        API->>Campaigns: Read published in-window campaign and items
        Campaigns-->>API: Visible campaign and item IDs or empty result
    end
    opt Campaign has selected items
        API->>Catalogue: Fetch up to 12 matching catalogue products
        Catalogue-->>API: Product rows
    end
    API-->>Client: 200 campaign and mapped products
    opt Staff saves campaign
        Client->>API: PUT campaign dates, publish flag, ordered item_ids
        API->>Auth: Validate staff claim and obtain token
        Auth-->>API: Staff access token
        API->>Campaigns: Create or update campaign
        Campaigns-->>API: Campaign saved
        API->>Campaigns: Delete old selections, then insert replacements
        Campaigns-->>API: Selection write result
        API->>Catalogue: Hydrate selected product rows
        Catalogue-->>API: Product rows
        API-->>Client: 200 saved campaign and products
    end
~~~
