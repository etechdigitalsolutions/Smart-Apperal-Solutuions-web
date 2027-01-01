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

export type DeviceVariant = "all" | "desktop" | "mobile";

export type ImageRecord = {
  image_id: string;
  bucket_name: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  width: number | null;
  height: number | null;
  category: ImageCategory;
  device_variant: DeviceVariant;
  entity_type: string | null;
  entity_id: string | null;
  alt_text: string | null;
  caption: string | null;
  link_url: string | null;
  display_order: number;
  is_public: boolean;
  is_active: boolean;
  promo_start_at: string | null;
  promo_end_at: string | null;
  uploaded_by_auth_id: string | null;
  created_at: string;
  updated_at: string;
  public_url?: string;
};

export type HeroBannerRecord = Pick<
  ImageRecord,
  | "image_id"
  | "storage_path"
  | "file_name"
  | "alt_text"
  | "caption"
  | "link_url"
  | "entity_type"
  | "entity_id"
  | "display_order"
  | "width"
  | "height"
  | "device_variant"
  | "promo_start_at"
  | "promo_end_at"
  | "created_at"
>;

export type PublicHeroBannerRecord = HeroBannerRecord & {
  public_url: string;
};

export type HomepageGalleryImage = Pick<
  ImageRecord,
  | "image_id"
  | "storage_path"
  | "file_name"
  | "alt_text"
  | "caption"
  | "link_url"
  | "entity_type"
  | "entity_id"
  | "display_order"
  | "width"
  | "height"
  | "device_variant"
  | "promo_start_at"
  | "promo_end_at"
  | "created_at"
> & {
  public_url: string;
};
