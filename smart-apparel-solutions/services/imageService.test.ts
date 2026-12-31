import { describe, expect, it } from "vitest";
import { selectHomepageGalleryImages } from "@/services/imageService";
import type { HomepageGalleryImage } from "@/types/images";

const galleryImage = (
  overrides: Partial<HomepageGalleryImage> = {},
): HomepageGalleryImage => ({
  image_id: "image-1",
  storage_path: "products/1/gallery.webp",
  file_name: "gallery.webp",
  alt_text: null,
  caption: null,
  link_url: null,
  entity_type: "product",
  entity_id: "1",
  display_order: 0,
  width: 1200,
  height: 600,
  device_variant: "all",
  promo_start_at: null,
  promo_end_at: null,
  created_at: "2026-01-01T00:00:00Z",
  public_url: "https://example.test/gallery.webp",
  ...overrides,
});

describe("selectHomepageGalleryImages", () => {
  it("uses the matching device variant and excludes the other variant", () => {
    const records = [
      galleryImage({ image_id: "desktop", entity_id: "1", device_variant: "desktop" }),
      galleryImage({ image_id: "mobile", entity_id: "1", device_variant: "mobile" }),
      galleryImage({
        image_id: "desktop-only",
        entity_id: "2",
        device_variant: "desktop",
      }),
    ];

    expect(selectHomepageGalleryImages(records, true).map((item) => item.image_id)).toEqual([
      "mobile",
    ]);
    expect(selectHomepageGalleryImages(records, false).map((item) => item.image_id)).toEqual([
      "desktop",
      "desktop-only",
    ]);
  });

  it("keeps separate gallery images for one product and filters scheduled images", () => {
    const records = [
      galleryImage({ image_id: "later", display_order: 1 }),
      galleryImage({ image_id: "second-image" }),
      galleryImage({
        image_id: "future",
        promo_start_at: "2026-07-01T00:00:00Z",
      }),
      galleryImage({
        image_id: "expired",
        promo_end_at: "2026-05-01T00:00:00Z",
      }),
      galleryImage({
        image_id: "first",
        display_order: 0,
        created_at: "2026-02-01T00:00:00Z",
      }),
    ];

    expect(
      selectHomepageGalleryImages(records, false, Date.parse("2026-06-01T00:00:00Z"))
        .map((item) => item.image_id),
    ).toEqual(["first", "second-image", "later"]);
  });
});
