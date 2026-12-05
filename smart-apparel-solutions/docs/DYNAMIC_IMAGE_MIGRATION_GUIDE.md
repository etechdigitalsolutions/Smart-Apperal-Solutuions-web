# Dynamic Image Management Guide

Managed content images use the shared service in `services/imageService.ts`, the `/api/images` routes, and the `website_images` metadata table. The image API contract is defined in `IMAGE_MANAGEMENT_API_DOCUMENTATION.md`; configure Supabase using `SUPABASE_STORAGE_SETUP.md`.

## Application integration

- Products resolve `image_path` and `gallery_paths` from `web_catalogue`, preserve the legacy `image_url` fallback, and use the same URLs for catalogue cards, product details, wishlist, cart, checkout and admin previews.
- Categories resolve managed `image_path` values from `web_categories` and preserve legacy image fields as fallback.
- Active and scheduled hero/promotional banners are loaded from `web_active_banners`; staff manage them at `/admin/banners`.
- Homepage, brand and blog images use active image records in the `homepage`, `brand` and `blog` categories.
- Customer profile avatars use the `user_avatar` category and can be previewed, uploaded, replaced and removed at `/account/profile`.
- Staff can review and manage entity-linked image records at `/admin/images` and category records at `/admin/categories`.
- Static brand identity, payment and social icons remain local UI assets rather than content images.

## Existing image references and fallback

Keep existing product/category URLs and public local fallback assets in place until the deployed database views return their managed paths. Products and categories continue to use legacy view URLs where present; `ManagedImage` falls back to the local logo when a remote image is absent or fails.

Do not delete existing public assets solely because managed image records are available. Confirm each replacement in the deployed storefront and mobile layout first.

## Unsupported workflow

The repair inquiry form currently has no backend submission endpoint, and the API contract does not define an inquiry upload/metadata endpoint. Its local image previews are therefore not persisted; users are explicitly informed that submitting the form is unavailable. Do not treat those previews as uploaded inquiry images.

## Deployment

Apply the migrations in order and verify that the external `web_categories` and `web_catalogue` views exist with the documented fields before deployment. Live upload, replacement and deletion tests require authenticated Supabase staff/customer accounts and must be run against the intended project.
