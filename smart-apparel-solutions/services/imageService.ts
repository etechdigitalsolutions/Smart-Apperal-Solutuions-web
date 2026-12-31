"use client";

import { FALLBACK_IMAGE_URL, getPublicImageUrl } from "@/lib/image-url";
import type {
  DeviceVariant,
  HomepageGalleryImage,
  ImageCategory,
  ImageRecord,
  PublicHeroBannerRecord,
} from "@/types/images";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const listCache = new Map<string, { expiresAt: number; records: ImageRecord[] }>();
const inFlightLists = new Map<string, Promise<ImageRecord[]>>();
let cacheGeneration = 0;

export type ImageFilters = {
  category?: ImageCategory;
  entityType?: string;
  entityId?: string;
  active?: boolean;
  page?: number;
  perPage?: number;
};

export type UploadImageOptions = {
  category: ImageCategory;
  entityType?: string;
  entityId?: string;
  altText?: string;
  caption?: string;
  linkUrl?: string;
  deviceVariant?: DeviceVariant;
  displayOrder?: number;
  promoStartAt?: string | null;
  promoEndAt?: string | null;
  isPublic?: boolean;
};

type ImageApiResult<T> = {
  success: boolean;
  data?: T;
  message?: string;
};

type OptimizedImage = {
  file: File;
  width: number;
  height: number;
};

export type ManagedPromotion = {
  id: string;
  name: string;
  desktop: string | null;
  mobile: string | null;
  alt: string;
  href: string;
  category: "hero_banner" | "promotional";
  display_order: number;
};

export type ManagedPromotionsResult = {
  promotions: ManagedPromotion[];
  banners: PublicHeroBannerRecord[];
};

export function selectHomepageGalleryImages(
  records: HomepageGalleryImage[],
  isMobile: boolean,
  now = Date.now(),
): HomepageGalleryImage[] {
  const device = isMobile ? "mobile" : "desktop";
  const eligible = records.filter((record) => {
    const startsAt = record.promo_start_at ? Date.parse(record.promo_start_at) : null;
    const endsAt = record.promo_end_at ? Date.parse(record.promo_end_at) : null;
    return (
      (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now)) &&
      (endsAt === null || (Number.isFinite(endsAt) && endsAt >= now))
    );
  });
  const groups = new Map<string, HomepageGalleryImage[]>();

  for (const record of eligible) {
    const groupId = record.entity_id
      ? `product:${record.entity_id}:${record.display_order}`
      : `image:${record.image_id}`;
    groups.set(groupId, [...(groups.get(groupId) ?? []), record]);
  }

  return [...groups.values()]
    .flatMap((variants) => {
      const deviceSpecific = variants.filter((variant) => variant.device_variant === device);
      return deviceSpecific.length
        ? deviceSpecific
        : variants.filter((variant) => variant.device_variant === "all");
    })
    .sort((left, right) =>
      left.display_order - right.display_order ||
      right.created_at.localeCompare(left.created_at),
    );
}

export async function fetchHomepageGalleryImages(): Promise<HomepageGalleryImage[]> {
    const records = await listImages({ category: "product_gallery", perPage: 100 });
    return records.flatMap((record) => {
      if (!record.storage_path.trim()) return [];
      const publicUrl = getPublicImageUrl(record.storage_path);
      if (publicUrl === FALLBACK_IMAGE_URL) return [];
      return [{
        image_id: record.image_id,
        storage_path: record.storage_path,
        file_name: record.file_name,
        alt_text: record.alt_text,
        caption: record.caption,
        link_url: record.link_url,
        entity_type: record.entity_type,
        entity_id: record.entity_id,
        display_order: record.display_order,
        width: record.width,
        height: record.height,
        device_variant: record.device_variant,
        promo_start_at: record.promo_start_at,
        promo_end_at: record.promo_end_at,
        created_at: record.created_at,
        public_url: publicUrl,
      }];
    });
}

let promotionsCache: { expiresAt: number; data: ManagedPromotionsResult } | null = null;
let promotionsRequest: Promise<ManagedPromotionsResult> | null = null;

function invalidateLists() {
  cacheGeneration += 1;
  listCache.clear();
  inFlightLists.clear();
  promotionsCache = null;
  promotionsRequest = null;
}

async function readResult<T>(response: Response): Promise<T> {
  const result = await response.json() as ImageApiResult<T>;
  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(result.message || `Image request failed (${response.status}).`);
  }
  return result.data;
}

function listKey(filters: ImageFilters): string {
  return new URLSearchParams(
    Object.entries(filters).reduce<Record<string, string>>((params, [key, value]) => {
      if (value !== undefined) params[key] = String(value);
      return params;
    }, {}),
  ).toString();
}

async function optimizeImage(file: File, category: ImageCategory): Promise<OptimizedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a valid image file.");
  }
  if (file.size < 1) {
    throw new Error("The selected image is empty.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be decoded by the browser.");
  }

  try {
    const maxDimension =
      category === "hero_banner" || category === "promotional" || category === "homepage"
        ? 1600
        : 1200;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    if (file.type === "image/gif") {
      if (file.size > MAX_FILE_SIZE) {
        throw new Error("Animated GIFs must be 5 MB or smaller.");
      }
      return { file, width, height };
    }
    if (file.type === "image/webp" && scale === 1 && file.size <= MAX_FILE_SIZE) {
      return { file, width: bitmap.width, height: bitmap.height };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image optimization is unavailable in this browser.");
    context.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.82, 0.72, 0.62, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality),
      );
      if (!blob) throw new Error("The browser could not encode this image as WebP.");
      if (blob.size > 0 && blob.size <= MAX_FILE_SIZE) {
        const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
        return {
          file: new File([blob], `${baseName}.webp`, { type: "image/webp" }),
          width,
          height,
        };
      }
    }
    throw new Error("The optimized image exceeds the 5 MB limit.");
  } finally {
    bitmap.close();
  }
}

export async function listImages(filters: ImageFilters = {}): Promise<ImageRecord[]> {
  const key = listKey(filters);
  const cacheable = filters.active !== false;
  if (cacheable) {
    const cached = listCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.records;
    const pending = inFlightLists.get(key);
    if (pending) return pending;
  }
  const generation = cacheGeneration;

  const query = new URLSearchParams();
  if (filters.category) query.set("category", filters.category);
  if (filters.entityType) query.set("entity_type", filters.entityType);
  if (filters.entityId) query.set("entity_id", filters.entityId);
  if (filters.active === false) query.set("active", "false");
  if (filters.page) query.set("page", String(filters.page));
  if (filters.perPage) query.set("per_page", String(filters.perPage));

  const queryString = query.toString();
  const request = fetch(`/api/images${queryString ? `?${queryString}` : ""}`)
    .then((response) => readResult<ImageRecord[]>(response))
    .then((records) => {
      if (cacheable && generation === cacheGeneration) {
        listCache.set(key, { records, expiresAt: Date.now() + 30_000 });
      }
      return records;
    });
  if (!cacheable) return request;

  const sharedRequest = request.finally(() => {
    if (inFlightLists.get(key) === sharedRequest) inFlightLists.delete(key);
  });
  inFlightLists.set(key, sharedRequest);
  return sharedRequest;
}

export async function fetchPromotions(): Promise<ManagedPromotionsResult> {
  if (promotionsCache && promotionsCache.expiresAt > Date.now()) {
    return promotionsCache.data;
  }
  if (promotionsRequest) return promotionsRequest;

  const generation = cacheGeneration;
  const request = fetch("/api/promotions")
    .then(async (response) => {
      const result = await response.json() as ImageApiResult<ManagedPromotion[]> & {
        banners?: PublicHeroBannerRecord[];
      };
      if (
        !response.ok ||
        !result.success ||
        !Array.isArray(result.data) ||
        !Array.isArray(result.banners)
      ) {
        throw new Error(result.message || `Image request failed (${response.status}).`);
      }
      return { promotions: result.data, banners: result.banners };
    })
    .then((data) => {
      if (generation === cacheGeneration) {
        promotionsCache = { data, expiresAt: Date.now() + 30_000 };
      }
      return data;
    })
    .finally(() => {
      if (promotionsRequest === request) promotionsRequest = null;
    });
  promotionsRequest = request;
  return request;
}

export async function uploadImage(
  source: File,
  options: UploadImageOptions,
): Promise<ImageRecord> {
  const optimized = await optimizeImage(source, options.category);
  const form = new FormData();
  form.append("file", optimized.file);
  form.append("category", options.category);
  form.append("width", String(optimized.width));
  form.append("height", String(optimized.height));
  if (options.entityType) form.append("entity_type", options.entityType);
  if (options.entityId) form.append("entity_id", options.entityId);
  if (options.altText) form.append("alt_text", options.altText);
  if (options.caption) form.append("caption", options.caption);
  if (options.linkUrl) form.append("link_url", options.linkUrl);
  if (options.deviceVariant) form.append("device_variant", options.deviceVariant);
  if (options.displayOrder !== undefined) {
    form.append("display_order", String(options.displayOrder));
  }
  if (options.promoStartAt) form.append("promo_start_at", options.promoStartAt);
  if (options.promoEndAt) form.append("promo_end_at", options.promoEndAt);
  if (options.isPublic === false) form.append("is_public", "false");

  const record = await readResult<ImageRecord>(
    await fetch("/api/images", { method: "POST", body: form }),
  );
  invalidateLists();
  return record;
}

export async function replaceImage(imageId: string, source: File): Promise<ImageRecord> {
  const existing = await getImageRecord(imageId);
  if (!existing) throw new Error("The image could not be found for replacement.");

  const optimized = await optimizeImage(source, existing.category);
  const form = new FormData();
  form.append("file", optimized.file);
  form.append("width", String(optimized.width));
  form.append("height", String(optimized.height));
  const record = await readResult<ImageRecord>(
    await fetch(`/api/images/${encodeURIComponent(imageId)}`, {
      method: "PUT",
      body: form,
    }),
  );
  invalidateLists();
  return record;
}

export async function getImageRecord(imageId: string): Promise<ImageRecord> {
  return readResult<ImageRecord>(
    await fetch(`/api/images/${encodeURIComponent(imageId)}`),
  );
}

export async function updateImage(
  imageId: string,
  update: Partial<Pick<
    ImageRecord,
    | "alt_text"
    | "caption"
    | "link_url"
    | "display_order"
    | "device_variant"
    | "is_active"
    | "promo_start_at"
    | "promo_end_at"
  >>,
): Promise<ImageRecord> {
  const record = await readResult<ImageRecord>(
    await fetch(`/api/images/${encodeURIComponent(imageId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    }),
  );
  invalidateLists();
  return record;
}

export async function deleteImage(imageId: string): Promise<void> {
  await readResult<{ deleted: boolean }>(
    await fetch(`/api/images/${encodeURIComponent(imageId)}`, { method: "DELETE" }),
  );
  invalidateLists();
}
