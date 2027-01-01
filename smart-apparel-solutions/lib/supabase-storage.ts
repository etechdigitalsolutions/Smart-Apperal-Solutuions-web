import "server-only";

import { randomUUID } from "node:crypto";
import type { ImageCategory, ImageRecord } from "@/types/images";
export type { ImageCategory, ImageRecord } from "@/types/images";

export const BUCKET = "website-images";
export const INQUIRY_BUCKET = "inquiry-images";
export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export class SupabaseImageError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "SupabaseImageError";
  }
}

const IMAGE_CATEGORIES = new Set<ImageCategory>([
  "product",
  "product_gallery",
  "product_thumbnail",
  "promotional",
  "hero_banner",
  "featured_product_card",
  "workshop_hero",
  "category",
  "subcategory",
  "brand",
  "user_avatar",
  "blog",
  "homepage",
  "misc",
]);

function getSupabaseUrl(): string {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  if (!url) throw new Error("Supabase URL is not configured.");
  return url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

function getAnonKey(): string {
  const key =
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  if (!key) throw new Error("Supabase anon key is not configured.");
  return key;
}

function encodeStoragePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function getRestBase(): string {
  return `${getSupabaseUrl()}/rest/v1`;
}

export function isImageCategory(value: string): value is ImageCategory {
  return IMAGE_CATEGORIES.has(value as ImageCategory);
}

export function validateImageFile(
  mimeType: string,
  sizeBytes: number,
): { valid: true } | { valid: false; reason: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      reason: "Unsupported image format. Use JPEG, PNG, WebP, AVIF or GIF.",
    };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_FILE_SIZE) {
    return {
      valid: false,
      reason: "Images must be between 1 byte and 5 MB after optimization.",
    };
  }
  return { valid: true };
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100) || "image";
}

function storagePathFor(
  category: ImageCategory,
  entityId: string | null,
  altText: string,
  fileName: string,
  mimeType: string,
  authUserId: string,
  displayOrder: number,
): string {
  const timestamp = Date.now();
  const name = slugify(altText || fileName.replace(/\.[^.]+$/, ""));
  const extension = mimeType === "image/gif" ? ".gif" : ".webp";

  switch (category) {
    case "product":
    case "product_gallery":
    case "product_thumbnail": {
      if (!entityId) throw new Error("Product image uploads require a product ID.");
      const suffix = category === "product_gallery"
        ? `-gallery-${displayOrder + 1}`
        : "";
      return `products/${encodeURIComponent(entityId)}/${timestamp}_${name}${suffix}${extension}`;
    }
    case "hero_banner":
      return `promotions/hero/${timestamp}_${name}${extension}`;
    case "promotional":
      return `promotions/${timestamp}_${name}${extension}`;
    case "category":
      if (!entityId) throw new Error("Category image uploads require a category ID.");
      return `categories/${encodeURIComponent(entityId)}/${timestamp}_${name}${extension}`;
    case "subcategory":
      if (!entityId) throw new Error("Subcategory image uploads require a subcategory ID.");
      return `categories/sub/${encodeURIComponent(entityId)}/${timestamp}_${name}${extension}`;
    case "brand":
      return `brands/${timestamp}_${name}${extension}`;
    case "user_avatar":
      return `avatars/${encodeURIComponent(authUserId)}/${timestamp}_${name}${extension}`;
    case "blog":
      if (!entityId) throw new Error("Blog image uploads require a post ID or slug.");
      return `blog/${timestamp}_${name}${extension}`;
    case "homepage":
      if (!entityId) throw new Error("Homepage image uploads require a section key.");
      return `homepage/${timestamp}_${name}${extension}`;
    case "featured_product_card":
      if (!entityId) throw new Error("Featured product card images require a product ID.");
      return `featured-cards/${encodeURIComponent(entityId)}/${randomUUID()}${extension}`;
    case "workshop_hero":
      return `workshop-hero/${randomUUID()}${extension}`;
    case "misc":
      return `misc/${timestamp}_${name}${extension}`;
  }
}

export function getPublicUrl(storagePath: string): string {
  return `${getSupabaseUrl()}/storage/v1/object/public/${BUCKET}/${encodeStoragePath(storagePath)}`;
}

function supabaseHeaders(accessToken: string, extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("apikey", getAnonKey());
  headers.set("Authorization", `Bearer ${accessToken}`);
  return headers;
}

async function responseError(response: Response, action: string): Promise<never> {
  const details = await response.text().catch(() => "");
  throw new SupabaseImageError(
    `${action} failed (${response.status})${details ? `: ${details}` : ""}`,
    response.status,
  );
}

export async function uploadToStorage(
  fileBuffer: ArrayBuffer,
  fileName: string,
  mimeType: string,
  category: ImageCategory,
  entityId: string | null,
  altText: string,
  authUserId: string,
  accessToken: string,
  displayOrder: number,
): Promise<{ path: string; publicUrl: string }> {
  const path = storagePathFor(
    category,
    entityId,
    altText,
    fileName,
    mimeType,
    authUserId,
    displayOrder,
  );
  const response = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`,
    {
      method: "POST",
      headers: supabaseHeaders(accessToken, { "Content-Type": mimeType }),
      body: fileBuffer,
    },
  );
  if (!response.ok) await responseError(response, "Storage upload");
  return { path, publicUrl: getPublicUrl(path) };
}

export async function deleteFromStorage(
  storagePath: string,
  accessToken: string,
): Promise<void> {
  const response = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${BUCKET}`,
    {
      method: "DELETE",
      headers: supabaseHeaders(accessToken, { "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [storagePath] }),
    },
  );
  if (!response.ok && response.status !== 404) {
    await responseError(response, "Storage delete");
  }
}

export async function insertImageRecord(
  data: Omit<ImageRecord, "image_id" | "created_at" | "updated_at" | "public_url">,
  accessToken: string,
): Promise<ImageRecord> {
  const response = await fetch(`${getRestBase()}/website_images`, {
    method: "POST",
    headers: supabaseHeaders(accessToken, {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    }),
    body: JSON.stringify(data),
  });
  if (!response.ok) await responseError(response, "Image metadata insert");
  const rows = await response.json() as ImageRecord[];
  if (!rows[0]) throw new Error("Image metadata insert returned no record.");
  return withPublicUrl(rows[0]);
}

export async function fetchImageRecord(
  imageId: string,
  accessToken?: string,
): Promise<ImageRecord | null> {
  const url = new URL(`${getRestBase()}/website_images`);
  url.searchParams.set("image_id", `eq.${imageId}`);
  url.searchParams.set("select", "*");
  const token = accessToken || getAnonKey();
  const response = await fetch(url, {
    headers: supabaseHeaders(token),
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) await responseError(response, "Image lookup");
  const rows = await response.json() as ImageRecord[];
  return rows[0] ? withPublicUrl(rows[0]) : null;
}

export async function updateImageRecord(
  imageId: string,
  patch: Partial<ImageRecord>,
  accessToken: string,
): Promise<ImageRecord> {
  const url = new URL(`${getRestBase()}/website_images`);
  url.searchParams.set("image_id", `eq.${imageId}`);
  const response = await fetch(url, {
    method: "PATCH",
    headers: supabaseHeaders(accessToken, {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    }),
    body: JSON.stringify(patch),
  });
  if (!response.ok) await responseError(response, "Image metadata update");
  const rows = await response.json() as ImageRecord[];
  if (!rows[0]) throw new Error("Image metadata update returned no record.");
  return withPublicUrl(rows[0]);
}

export async function deleteImageRecord(
  imageId: string,
  accessToken: string,
): Promise<void> {
  const url = new URL(`${getRestBase()}/website_images`);
  url.searchParams.set("image_id", `eq.${imageId}`);
  const response = await fetch(url, {
    method: "DELETE",
    headers: supabaseHeaders(accessToken, { Prefer: "return=minimal" }),
  });
  if (!response.ok) await responseError(response, "Image metadata delete");
}

export async function createInquirySignedUrl(
  path: string,
  accessToken: string,
): Promise<string> {
  const response = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/sign/${INQUIRY_BUCKET}/${encodeStoragePath(path)}`,
    {
      method: "POST",
      headers: supabaseHeaders(accessToken, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn: 300 }),
    },
  );
  if (!response.ok) await responseError(response, "Inquiry image signed URL");
  const body = await response.json() as { signedURL?: string };
  if (!body.signedURL) throw new Error("Supabase did not return a signed URL.");
  return `${getSupabaseUrl()}/storage/v1${body.signedURL}`;
}

export function getInquiryStoragePath(
  authUserId: string,
  reference: string,
  contentHash: string,
  mimeType: string,
): string {
  const extensionByMimeType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensionByMimeType[mimeType];
  if (!extension) throw new SupabaseImageError("Unsupported inquiry image type.", 422);
  if (!/^[0-9a-f]{64}$/.test(contentHash)) {
    throw new SupabaseImageError("Invalid inquiry image fingerprint.", 400);
  }
  const safeReference = reference.replace(/[^A-Z0-9-]/gi, "").slice(0, 64);
  if (!safeReference) throw new SupabaseImageError("Invalid inquiry reference.", 400);
  return `${authUserId}/${safeReference}/${contentHash}.${extension}`;
}

export async function uploadInquiryImage(
  fileBuffer: ArrayBuffer,
  storagePath: string,
  mimeType: string,
  accessToken: string,
): Promise<void> {
  const response = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${INQUIRY_BUCKET}/${encodeStoragePath(storagePath)}`,
    {
      method: "POST",
      headers: supabaseHeaders(accessToken, {
        "Content-Type": mimeType,
        "x-upsert": "true",
      }),
      body: fileBuffer,
    },
  );
  if (!response.ok) await responseError(response, "Inquiry image upload");
}

export async function deleteInquiryImage(
  storagePath: string,
  accessToken: string,
): Promise<void> {
  const response = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${INQUIRY_BUCKET}`,
    {
      method: "DELETE",
      headers: supabaseHeaders(accessToken, { "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [storagePath] }),
    },
  );
  if (!response.ok && response.status !== 404) {
    await responseError(response, "Inquiry image cleanup");
  }
}

export function withPublicUrl(record: ImageRecord): ImageRecord {
  return { ...record, public_url: getPublicUrl(record.storage_path) };
}
