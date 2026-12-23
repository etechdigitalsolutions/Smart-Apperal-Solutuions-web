# Mahamu Workshop Inquiry API Specification (SEP-085)

**Status:** Proposed backend contract; no API or frontend changes are made by this document.

This specification documents the current Mahamu form and the existing inquiry path, then proposes the smallest compatible API extension. **Verified** statements describe repository behavior; **Proposed** statements are requirements for a future implementation and must not be mistaken for an existing endpoint contract.

## Current Frontend Behavior

| Finding | Evidence |
|---|---|
| `/mahamu` renders a `Tell us about your workshop` form with Name, Phone, Email, and Workshop requirements. Each field is required and has a `maxLength`; no form input currently has a `name` attribute. | [Mahamu page](<../../app/(storefront)/mahamu/page.tsx>) |
| Its submit handler prevents the browser's default submission and sets an error state. It does not read form values, call a service, generate a reference, or make an HTTP request. | [Mahamu page](<../../app/(storefront)/mahamu/page.tsx>) |
| Contact and Service & Repair submit through `submitServiceInquiry()` to the `inquiries` API service. It sends `FormData` containing `inquiryType`, `reference`, `name`, `email`, `phone`, `model`, and `message`; Service & Repair also sends image files. | [Contact page](<../../app/(storefront)/contact/page.tsx>), [Service & Repair page](<../../app/(storefront)/services-repair/page.tsx>), [inquiry service](../../services/inquiryService.ts) |
| The browser's default API base is `/api`; `apiFetch` sends same-origin credentials, adds JSON content type for JSON bodies, and leaves `FormData` content type/boundary to the browser. | [API client](../../lib/api/client.ts) |
| The existing Next.js `POST /api/inquiries` route currently parses `multipart/form-data`, requires a verified customer, and accepts only `General` and `Service & Repair`. | [Inquiry API route](../../app/api/inquiries/route.ts) |
| The Postman collection describes customer inquiries as including Contact, Mahamu, and Service & Repair, but its create example uses `Service & Repair`; it does not define a Mahamu type. Its direct Supabase request includes `website_customer_id`, while the Next.js BFF derives that ID from the authenticated customer. | [Postman collection](<../../eTech_SmartStock_Postman_Collection (1).json>) |

The Mahamu page itself currently has no authentication check, loading state, field-level error state, or success state. Because the existing inquiry endpoint requires a customer account, future frontend integration must add the appropriate sign-in experience; this is not implemented here.

## A. API Overview

| Item | Proposed requirement |
|---|---|
| Client-facing endpoint | `POST /api/inquiries` — reuse and extend the existing same-origin Next.js inquiry route; this is not a new route today. |
| Method | `POST` |
| Purpose | Submit a customer's Mahamu workshop / production requirements for follow-up. |
| Authentication | Require a verified, signed-in customer session, consistent with Contact and Service & Repair. Anonymous requests return `401`; an authenticated non-customer account returns `403`. |
| Inquiry type | **Proposed persisted value:** `Mahamu Workshop Inquiry`. The existing values are human-readable (`General`, `Service & Repair`), and the account page displays unrecognized values verbatim. This value is not currently accepted by the inquiry API. |
| Response format | JSON |
| Persistence path | The BFF currently writes to Supabase PostgREST resource `/inquiries` using the verified customer's access token. The browser should call the BFF, not write directly to the table. |

The current browser-to-BFF request is `multipart/form-data` because the shared route supports image uploads. Mahamu has no files. The JSON contract below is the proposed data-only contract; the route must be extended to parse it, or the future client must send equivalent `FormData` fields using the existing transport. Do not claim that the current route already accepts this JSON body.

## B. Request Headers

### Browser to the Next.js BFF

| Header | Requirement |
|---|---|
| `Accept` | `application/json` |
| `Content-Type` | `application/json` for the proposed contract below. If retaining the existing `FormData` transport, use `multipart/form-data` and let the browser set the boundary. |
| Session cookie | Browser-managed, same-origin session cookie. The existing `apiFetch` uses `credentials: "same-origin"`; callers should not construct or expose the cookie manually. |
| `Authorization` | No customer JWT is required from browser JavaScript when using the BFF. The server verifies its session and supplies the access token downstream. |

### BFF to Supabase, following the current inquiry route

The server-side PostgREST request uses the configured `apikey`, `Authorization: Bearer <verified customer access token>`, `Content-Type: application/json`, and `Prefer: return=representation`. Never use a staff JWT for customer submissions. Do not accept `website_customer_id` from the browser as the source of ownership.

The Postman collection documents the direct Supabase pattern (`apikey`, customer JWT, JSON body, and `Prefer: return=representation`). That is a downstream pattern, not the current browser-to-Next.js request.

## C. Request Payload

### Proposed JSON example

```json
{
  "inquiryType": "Mahamu Workshop Inquiry",
  "reference": "INQ-20261222-8A31F6012D834EB39D98246A3B4D97C1",
  "name": "Nimal Perera",
  "phone": "0771234567",
  "email": "nimal@example.com",
  "model": "",
  "message": "We run a 12-person garment workshop and need guidance on machines for knitwear production."
}
```

`message` carries the Mahamu form's **Workshop requirements** text. `model` is not a Mahamu form field; the existing shared service contract includes it, so use an empty string (or `null` only if the backend schema confirms it is accepted). The current route requires `reference` and validates the `INQ-YYYYMMDD-<32 uppercase hex>` format. The Postman create example's `INQ-20261128-001` does not match that route validator, so treat it as a legacy example rather than the current BFF contract. The Mahamu page does not generate a reference today; future integration must generate it using the current convention, or the backend must explicitly take responsibility for generating it. The displayed value above is an example, not a value supplied by the current page.

`inquiryType` is shown to make the proposed contract explicit, but the backend must validate or assign the fixed Mahamu type. It must not permit callers to use this endpoint to create arbitrary inquiry types.

### Field reference

| API field | Form field / source | Type | Required | Verified frontend limit / rule | Proposed backend validation and mapping |
|---|---|---:|:---:|---|---|
| `name` | Name | string | Yes | Required; `maxLength=100`; plain text input. No minimum length is set in the Mahamu page. | Trim; reject empty; cap at 100 characters. The shared inquiry route currently requires 2–120 characters, so use a Mahamu-specific 2–100 rule or align the frontend in a separate task. |
| `phone` | Phone | string | Yes | Required; `type="tel"`; `maxLength=25`; no Mahamu-specific pattern is set. | Trim; validate a reasonable phone format. The shared API validator accepts 7–15 digits with common formatting characters; do not apply the Service & Repair UI's Sri Lankan-only `07xxxxxxxx` rule to Mahamu unless business requirements confirm it. |
| `email` | Email | string | Yes | Required; `type="email"`; `maxLength=254`. | Trim; validate email syntax and maximum length 254, following the shared API validator. |
| `message` | Workshop requirements | string | Yes | Required textarea; `maxLength=2000`; no `minLength` is set in the Mahamu page. | Trim; reject empty; enforce a maximum of 2000 characters. The shared inquiry API currently requires 10–5000 characters; adopting its 10-character minimum for Mahamu would be stricter than this form and should be coordinated. |
| `inquiryType` | Server-assigned Mahamu classification | string | Yes, fixed | No type selector exists on the page. | Set or allow only `Mahamu Workshop Inquiry`; never trust arbitrary client values. |
| `reference` | Request reference; not currently present in the form | string | Required by the current shared route | The Mahamu page does not generate one. The current API route requires `^INQ-\d{8}-[0-9A-F]{32}$`. | Generate using the established format in the future client integration, or explicitly generate it in the BFF. Do not ask the customer to type it. |
| `model` | Not present on the Mahamu form | string / nullable | No Mahamu input | Shared `InquiryRecord` supports `string \| null`; the current BFF writes a string. | Store blank/null only after confirming the real column constraint; no new model field should be invented for this form. |
| `website_customer_id` | Authenticated customer identity | string or number | Not supplied by client | Not a Mahamu form field. | Derive from the verified customer session, as the current BFF does. Reject attempts to use a caller-supplied customer ID for ownership. |

The current Mahamu inputs have no `name` attributes, so the existing browser form cannot currently produce a named `FormData` payload. Future frontend integration must add request-field wiring separately.

## D. Backend Processing Requirements

1. **Parse and validate:** Accept the agreed JSON contract (or equivalent form fields), enforce a body-size limit, trim user text, validate required fields and lengths, and return a field-specific client error for invalid input.
2. **Verify identity:** Resolve the same-origin session on the server and require a verified customer. Do not trust customer IDs, roles, or access tokens from the request body.
3. **Assign classification:** Set the persisted inquiry type to `Mahamu Workshop Inquiry` after validating the request. Extend the existing application allowlist; do not silently store it as `General` or `Service & Repair`.
4. **Create a reference:** Use the existing `INQ-YYYYMMDD-<32 uppercase hex>` convention. The current Mahamu page does not produce one, so agree whether the BFF or a future client change owns generation before implementation.
5. **Persist using the existing inquiry model:** Map `name`, `email`, `phone`, and `message` to the corresponding existing inquiry fields; set `website_customer_id` from the verified customer. Set `model` to the agreed empty/null representation. This form has no image uploads.
6. **Return a representation:** Return the created inquiry with its `inquiry_id`, `reference`, `inquiry_type`, customer contact details, `model`, `message`, `status`, and `created_at`. The current route uses `Prefer: return=representation` and returns `201` for a new record.
7. **Preserve retry behavior:** The shared route looks up an existing inquiry by `reference` and customer before creating it. Retain this ownership-scoped behavior if the Mahamu request uses the same reference convention.

### Proposed request flow

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Browser as "Customer browser"
    participant Bff as "Next.js inquiry API"
    participant Session as "Customer session"
    participant Supabase as "Supabase inquiries API"

    Browser->>Bff: POST /api/inquiries
    Bff->>Session: Verify customer session
    alt Verified customer
        Session-->>Bff: Customer ID and access token
        Bff->>Bff: Validate fields and assign Mahamu type
        alt Valid payload
            Bff->>Supabase: Insert inquiry with customer JWT
            Supabase-->>Bff: Created inquiry row
            Bff-->>Browser: 201 with inquiry reference and details
        else Invalid payload
            Bff-->>Browser: 400 with field errors
        end
    else Missing or invalid customer session
        Session-->>Bff: No verified customer
        Bff-->>Browser: 401 sign-in required
    end
```

## E. Database Requirements

### Existing frontend assumptions

- The existing BFF writes inquiry records to a Supabase PostgREST resource named `/inquiries` and refers to `inquiry_id`, `reference`, `inquiry_type`, `website_customer_id`, `customer_name`, `customer_email`, `customer_phone`, `model`, and `message`.
- The inquiry service's record type also includes `status`, `created_at`, and optional image metadata. The Admin Portal and My Inquiries screens consume those fields.
- The Service & Repair migration explicitly says the inquiry tables are part of the backend schema and are not created by that migration. It verifies `inquiries.inquiry_id` and `inquiries.website_customer_id` exist before applying customer/staff RLS policies.

### Recommendation

The existing inquiry model appears reusable. Store workshop requirements in the existing `message` field, and use existing customer contact and ownership fields. No additional database column or new inquiry table is indicated by the frontend. The Mahamu form has no image or machine-model field.

| Proposed API value | Existing inquiry field | Notes |
|---|---|---|
| `inquiryType` | `inquiry_type` | Persist the distinct Mahamu classification. |
| `reference` | `reference` | Use the current BFF's validated reference format. |
| `name` | `customer_name` | Customer-provided contact name. |
| `email` | `customer_email` | Customer-provided contact email. |
| `phone` | `customer_phone` | Customer-provided contact phone. |
| `model` | `model` | No Mahamu input; blank/null only as confirmed by schema. |
| `message` | `message` | Store the complete Workshop requirements text. |
| Verified customer session | `website_customer_id` | Set server-side; never accept as a trusted client value. |
| Backend/database value | `status`, `created_at` | Return these fields; exact defaults and constraints require backend confirmation. |

The `inquiry_type` value must be extended in both the API allowlist and any database check constraint / enum that restricts it. A prior migration updates the existing type allowlist to include `General`, but the frontend source does not establish the full database constraint or prove that `Mahamu Workshop Inquiry` is currently permitted.

### Requires backend/database confirmation

- Confirm the actual table definition, column types/nullability, foreign keys, indexes, and whether `model` accepts an empty string or `NULL`. These cannot be established from the frontend.
- Confirm how `status` and `created_at` are assigned. The API response model consumes them, but the POST handler does not set either value; `Pending` and a server timestamp are proposed response values, not verified database defaults.
- Confirm whether `reference` is unique and whether the existing reference lookup is sufficient for retry/idempotency behavior.
- Confirm whether the database type constraint accepts a human-readable `Mahamu Workshop Inquiry` value. If the schema requires a stable code such as `WORKSHOP_INQUIRY`, the API must map that code to the required display label for both Admin and My Inquiries; the current frontend displays raw values for non-General types.
- Confirm RLS/grants are deployed in the target database. The repository migration defines customer ownership and staff access policies, but this document does not inspect or change the live database.

## F. Response Structure

The examples below are **proposed**. The current inquiry BFF wraps results as `{ "success": true, "data": ... }`; its validation errors currently return a message without a field-error map.

### Successful submission — `201 Created`

```json
{
  "success": true,
  "data": {
    "inquiry_id": 321,
    "reference": "INQ-20261222-8A31F6012D834EB39D98246A3B4D97C1",
    "inquiry_type": "Mahamu Workshop Inquiry",
    "website_customer_id": 9001,
    "customer_name": "Nimal Perera",
    "customer_email": "nimal@example.com",
    "customer_phone": "0771234567",
    "model": "",
    "message": "We run a 12-person garment workshop and need guidance on machines for knitwear production.",
    "status": "Pending",
    "created_at": "2026-12-22T16:30:00.000Z",
    "inquiry_images": []
  }
}
```

`website_customer_id` must be the authenticated customer's ID. `Pending` is the proposed initial status and must be confirmed against the database's actual status convention.

### Validation failure — `400 Bad Request` (or `422 Unprocessable Content`)

```json
{
  "success": false,
  "message": "Please correct the highlighted fields.",
  "errors": {
    "email": "Enter a valid email address.",
    "message": "Workshop requirements are required."
  }
}
```

The field-error map is a proposal. Current frontend API helpers surface the top-level `message`; a future frontend change is needed to render `errors` next to fields.

### Unauthenticated request — `401 Unauthorized`

```json
{
  "success": false,
  "message": "Please sign in with a customer account to submit an inquiry."
}
```

Return `403 Forbidden` when a session exists but it is not a verified customer account, consistent with the current BFF.

### Server error — `500 Internal Server Error`

```json
{
  "success": false,
  "message": "Unable to submit your inquiry right now. Please try again."
}
```

Log internal database details server-side only. The existing route currently uses `502` for Supabase failures and `500` for unexpected listing failures; align the chosen status convention across the inquiry API and document it for the client.

## G. Admin Portal Integration

The Admin Portal already loads inquiries through `listInquiries()` → `GET /api/inquiries`. The BFF recognizes staff sessions and queries `/inquiries?select=*,inquiry_images(*)&order=created_at.desc&limit=100`; the admin page displays the raw `inquiry_type`, reference, date, customer name/email/phone, model when present, message, attachments, and status controls.

To make Mahamu submissions visible:

- Persist the correct `inquiry_type`, contact data, `message`, reference, and initial status in the existing record.
- Ensure the staff-authorized GET query and RLS policy include the new type; the current UI does not filter by type.
- Keep `message` as the workshop requirements text so staff can read the original request.
- Return the inquiry fields expected by `InquiryRecord`; no separate Admin Portal endpoint is indicated.

## H. Customer My Inquiries Integration

The account page calls the same `listInquiries()` → `GET /api/inquiries` endpoint. The BFF passes the verified customer access token; the existing RLS migration restricts customer reads to rows whose `website_customer_id` matches the authenticated customer's ID.

The account page maps only the exact value `General` to `General Enquiry`; all other `inquiry_type` values are displayed as-is. It uses `model || inquiryLabel` for the card heading and displays the reference, timestamp, status, and `message`.

Therefore, to display **Mahamu Workshop Inquiry** without a frontend label change, the response's `inquiry_type` should be exactly `Mahamu Workshop Inquiry`. The inquiry must be associated with the customer resolved from the verified session, never an ID supplied by the browser.

## I. Security and Validation

- Require and verify a customer session on the server for every submission. The current Mahamu page has no auth guard, so the future frontend must handle the expected sign-in response.
- Reuse the inquiry route's origin validation for browser POSTs. Reject untrusted origins; do not rely on the client-side form as an authorization control.
- Derive customer ownership from the verified session and pass the customer JWT downstream. Never accept a caller-selected `website_customer_id`, staff role, or JWT as trusted input.
- Keep RLS ownership checks enabled for customer inserts and reads, with staff-only access for administrative updates. The repository's inquiry migration expresses this boundary; verify it is deployed.
- Validate type server-side against the Mahamu-specific constant. Do not let a caller create a General or Service & Repair record by changing an arbitrary request property.
- Enforce required fields and maximum lengths on the server, even though the browser has HTML `required` and `maxLength` attributes. Trim input and reject empty-after-trim values.
- Treat all submitted text as untrusted. Persist text as data and render it as text; do not interpret it as HTML or concatenate it into SQL.
- Keep database and authentication details out of public error bodies. Return stable client-facing messages and log useful internal diagnostics server-side.
- Consider request throttling / abuse controls in the backend deployment. No Mahamu-specific rate limit is visible in the frontend.

## J. Backend Developer Implementation Checklist

- [ ] Extend the existing `POST /api/inquiries` BFF contract rather than treating a new Mahamu API as already present.
- [ ] Agree on JSON versus the existing `FormData` transport; if JSON is used, add explicit JSON parsing because the current route calls `request.formData()`.
- [ ] Add `Mahamu Workshop Inquiry` to the API's allowed types and confirm/update any database type constraint or enum.
- [ ] Validate `name`, `phone`, `email`, and `message` against the Mahamu limits in this document; keep the Mahamu `message` maximum at 2000 characters.
- [ ] Decide whether the BFF or future frontend integration generates the existing-format reference. Do not require a customer-entered reference.
- [ ] Derive `website_customer_id` and the customer JWT from the verified session; never trust a request-body customer ID.
- [ ] Persist the inquiry using the existing model, mapping workshop requirements to `message`; do not add columns unless schema investigation proves they are needed.
- [ ] Return the created representation with ID, reference, exact type, status, and creation timestamp; confirm database defaults for status and timestamp.
- [ ] Confirm RLS, grants, reference uniqueness, and type constraints in the target Supabase database.
- [ ] Verify staff can see and update the new inquiry through Admin Portal list/update flows.
- [ ] Verify only the owning customer can see it under My Inquiries and that its label is `Mahamu Workshop Inquiry`.
- [ ] Add backend tests for valid submission, each field validation, anonymous `401`, non-customer `403`, customer ownership, type assignment, persistence mapping, and safe upstream failures.
- [ ] Coordinate a separate frontend task to wire form values, add field names, authentication UX, loading/success/error states, and display field-level errors if the proposed error map is adopted.

## Verified Source Files

- [Mahamu form](<../../app/(storefront)/mahamu/page.tsx>)
- [Contact form](<../../app/(storefront)/contact/page.tsx>)
- [Service & Repair form](<../../app/(storefront)/services-repair/page.tsx>)
- [Inquiry API route](../../app/api/inquiries/route.ts)
- [Inquiry service and record type](../../services/inquiryService.ts)
- [API client conventions](../../lib/api/client.ts)
- [Admin inquiry management](<../../app/(admin)/admin/inquiries/page.tsx>)
- [Customer My Inquiries page](<../../app/(dashboard)/account/inquiries/page.tsx>)
- [Inquiry ownership migration](../../supabase/migrations/20261208215500_service_repair_inquiries.sql)
- [General inquiry type migration](../../supabase/migrations/20261222010000_allow_general_inquiries.sql)
- [Postman inquiry contract](<../../eTech_SmartStock_Postman_Collection (1).json>)
