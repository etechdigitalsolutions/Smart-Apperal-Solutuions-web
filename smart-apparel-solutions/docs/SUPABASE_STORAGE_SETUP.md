# Supabase Storage Setup

The application uses the Supabase anon key plus the signed-in customer/staff JWT. PostgreSQL RLS and Storage policies enforce image permissions. A service-role key is neither required nor supported by the frontend image routes.

## Environment

Configure these values in the deployment environment (and local `.env.local`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<public-anon-key>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<public-anon-key>
```

`NEXT_PUBLIC_` values are public. Never put a service-role key in the browser or image routes.

## Apply database and Storage migrations

Apply migrations in order:

1. `supabase/migrations/20261128000000_dynamic_image_management.sql`
2. `supabase/migrations/20261129000000_dynamic_image_management.sql`
3. `supabase/migrations/20261208215500_service_repair_inquiries.sql` (after the backend has created `public.inquiries` and `public.inquiry_images`)

The second migration aligns the earlier `website_images` columns and policies with the documented API contract, creates the public `website-images` bucket and private `inquiry-images` bucket, and enforces the documented 5 MB MIME-type limits.

The service inquiry migration does not create or alter inquiry columns. It verifies the documented tables/ownership columns and auth helper functions exist, then enables RLS with customer ownership and staff access policies. It also permits authenticated customers to clean up inquiry image files only inside their own `inquiry-images/{auth.uid()}/` folder. If the external database schema differs from the Postman collection, stop and reconcile the migration with the actual schema before applying it.

The public storefront also requires the backend-provided `web_categories` and `web_catalogue` views described in `IMAGE_MANAGEMENT_API_DOCUMENTATION.md`. They are not created by these image-only migrations; ensure they exist in the target Supabase project before deployment.

## Authentication and permissions

- Public storefront reads use the anon key and are restricted to active, public image records.
- Admin image changes use the signed-in staff JWT.
- Customer avatar changes use the customer JWT and the user's own `avatars/{auth.uid()}/` path.
- Inquiry image signed URLs use the authenticated customer's or staff member's JWT and expire after five minutes.
- Do not bypass these policies with a service-role key.

## Verify

1. Confirm both buckets have the expected visibility, 5 MB limit and allowed MIME types.
2. Confirm the backend helper functions `public.auth_account_kind()` and `public.auth_customer_id()` exist, then confirm `website_images` has RLS enabled and the staff/customer policies from the migration.
3. Check public reads of `web_active_banners`, `web_categories` and `web_catalogue`.
4. As staff, upload, replace, deactivate, activate and delete a banner from `/admin/banners`.
5. As a customer, upload and remove an avatar from `/account/profile`.
6. Confirm anonymous writes and cross-user avatar paths are rejected by RLS.
7. As an authenticated customer, submit a Service & Repair inquiry with and without images, then verify the inquiry and `inquiry_images` rows as that customer and as staff.
