import { NextRequest, NextResponse } from "next/server";
import {
  customerSessionFromAuth,
  createSupabaseServerClient,
  isSupabaseConfigured,
  supabaseFetch,
} from "@/lib/supabase-server";
import {
  BUCKET,
  deleteFromStorage,
  insertImageRecord,
  isImageCategory,
  MAX_FILE_SIZE,
  SupabaseImageError,
  uploadToStorage,
  validateImageFile,
  withPublicUrl,
} from "@/lib/supabase-storage";
import type { DeviceVariant, ImageCategory, ImageRecord } from "@/types/images";

const DEVICE_VARIANTS = new Set<DeviceVariant>(["all", "desktop", "mobile"]);
const ENTITY_TYPES = new Set([
  "product",
  "category",
  "subcategory",
  "brand",
  "user",
  "promotion",
  "blog",
  "homepage",
  "inquiry",
  "featured_product",
  "workshop_hero",
]);

function err(message: string, status = 400) {
  return NextResponse.json({ flag: false, success: false, message }, { status });
}

function parseInteger(value: FormDataEntryValue | null, fallback: number): number {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

function requiredEntityType(category: ImageCategory): string | null {
  switch (category) {
    case "product":
    case "product_gallery":
    case "product_thumbnail":
      return "product";
    case "category":
      return "category";
    case "subcategory":
      return "subcategory";
    case "brand":
      return "brand";
    case "hero_banner":
    case "promotional":
      return "promotion";
    case "user_avatar":
      return "user";
    case "blog":
      return "blog";
    case "homepage":
      return "homepage";
    case "featured_product_card":
      return "featured_product";
    case "workshop_hero":
      return "workshop_hero";
    case "misc":
      return null;
  }
}

function errorStatus(error: unknown): number {
  return error instanceof SupabaseImageError ? error.status : 500;
}

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const [{ data: userData }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  const user = userData.user;
  const accessToken = user && sessionData.session
    ? sessionData.session.access_token
    : undefined;
  const isStaff = user?.app_metadata?.account_kind === "staff";
  const params = new URLSearchParams({
    select: "*",
    order: "display_order.asc,created_at.desc",
    limit: String(Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("per_page")) || 50))),
    offset: String((Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1) - 1) *
      Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("per_page")) || 50))),
  });
  const active = request.nextUrl.searchParams.get("active");
  if (active === "false" && !isStaff) return err("Staff access required.", 403);
  if (active !== "false") {
    params.set("is_active", "eq.true");
    params.set("is_public", "eq.true");
  }

  for (const [queryKey, column] of [
    ["category", "category"],
    ["entity_type", "entity_type"],
    ["entity_id", "entity_id"],
  ] as const) {
    const value = request.nextUrl.searchParams.get(queryKey);
    if (value) params.set(column, `eq.${value}`);
  }

  try {
    const response = await supabaseFetch(
      `/website_images?${params}`,
      { headers: { Prefer: "count=exact" } },
      accessToken,
    );
    if (!response.ok) return err("Unable to fetch images.", response.status);

    const rows = await response.json() as ImageRecord[];
    const total = Number(response.headers.get("content-range")?.split("/")[1]) || rows.length;
    const data = rows.map(withPublicUrl);
    return NextResponse.json({
      flag: true,
      success: true,
      data,
      pagination: {
        page: Number(params.get("offset")) / Number(params.get("limit")) + 1,
        per_page: Number(params.get("limit")),
        total,
      },
      page: Number(params.get("offset")) / Number(params.get("limit")) + 1,
      perPage: Number(params.get("limit")),
      total,
    });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Unable to fetch images.", 503);
  }
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error: userError }, { data: sessionData }] =
    await Promise.all([supabase.auth.getUser(), supabase.auth.getSession()]);
  const user = userData.user;
  const accessToken = sessionData.session?.access_token;
  if (userError || !user || !accessToken) return err("Authentication required.", 401);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return err("Expected multipart/form-data.");
  }

  const file = formData.get("file");
  const categoryValue = formData.get("category");
  if (!(file instanceof File)) return err("No file provided.");
  if (typeof categoryValue !== "string" || !isImageCategory(categoryValue)) {
    return err("Unsupported image category.");
  }
  const category: ImageCategory = categoryValue;
  const isStaff = user.app_metadata?.account_kind === "staff";
  const isAvatar = category === "user_avatar";
  if (!isStaff && !isAvatar) {
    return err("Only staff can upload this type of image.", 403);
  }

  const validation = validateImageFile(file.type, file.size);
  if (!validation.valid) return err(validation.reason, 422);
  if (file.size > MAX_FILE_SIZE) return err("Image exceeds the 5 MB limit.", 422);

  const suppliedEntityId = formData.get("entity_id");
  const suppliedEntityType = formData.get("entity_type");
  let entityId = typeof suppliedEntityId === "string" ? suppliedEntityId.trim() : "";
  let entityType = typeof suppliedEntityType === "string" ? suppliedEntityType.trim() : "";
  if (entityType && !ENTITY_TYPES.has(entityType)) return err("Unsupported entity type.", 422);
  if (entityType && requiredEntityType(category) && entityType !== requiredEntityType(category)) {
    return err(`The ${category} category requires entity_type "${requiredEntityType(category)}".`, 422);
  }

  if (isAvatar && !isStaff) {
    const customer = await customerSessionFromAuth(user, { access_token: accessToken });
    if (!customer) return err("Customer account required for avatar uploads.", 403);
    entityId = customer.customerId;
    entityType = "user";
  }
  if (!entityType) entityType = requiredEntityType(category) || "";
  if (
    (category === "product" || category === "product_gallery" ||
      category === "product_thumbnail" || category === "category" ||
      category === "subcategory" || category === "blog" || category === "homepage" ||
      category === "featured_product_card") &&
    !entityId
  ) return err(`${category} image uploads require an entity ID.`, 422);
  const entityIdValue = entityId || null;
  const altTextValue = formData.get("alt_text");
  const altText = typeof altTextValue === "string" ? altTextValue.trim() : "";
  const captionValue = formData.get("caption");
  const caption = typeof captionValue === "string" ? captionValue.trim() : "";
  const linkUrlValue = formData.get("link_url");
  const linkUrl = typeof linkUrlValue === "string" ? linkUrlValue.trim() : "";
  const deviceVariantValue = formData.get("device_variant");
  if (typeof deviceVariantValue === "string" &&
    !DEVICE_VARIANTS.has(deviceVariantValue as DeviceVariant)) {
    return err("device_variant must be all, desktop or mobile.", 422);
  }
  const deviceVariant = typeof deviceVariantValue === "string" &&
    DEVICE_VARIANTS.has(deviceVariantValue as DeviceVariant)
    ? deviceVariantValue as DeviceVariant
    : "all";
  const displayOrderValue = formData.get("display_order");
  const displayOrder = parseInteger(displayOrderValue, 0);
  if (typeof displayOrderValue === "string" &&
    displayOrderValue.trim() !== "" &&
    !Number.isSafeInteger(Number(displayOrderValue))) {
    return err("Display order must be a non-negative integer.", 422);
  }
  if (displayOrder < 0) return err("Display order cannot be negative.", 422);

  const promoStartValue = formData.get("promo_start_at");
  const promoEndValue = formData.get("promo_end_at");
  const promoStart = typeof promoStartValue === "string" && promoStartValue
    ? promoStartValue
    : null;
  const promoEnd = typeof promoEndValue === "string" && promoEndValue
    ? promoEndValue
    : null;
  if (promoStart && Number.isNaN(Date.parse(promoStart))) {
    return err("Invalid promotion start date.", 422);
  }
  if (promoEnd && Number.isNaN(Date.parse(promoEnd))) {
    return err("Invalid promotion end date.", 422);
  }
  if (promoStart && promoEnd && Date.parse(promoEnd) <= Date.parse(promoStart)) {
    return err("Promotion end must be later than its start.", 422);
  }

  const widthValue = formData.get("width");
  const heightValue = formData.get("height");
  const width = parseInteger(widthValue, 0);
  const height = parseInteger(heightValue, 0);
  for (const [label, value, parsed] of [
    ["width", widthValue, width],
    ["height", heightValue, height],
  ] as const) {
    if (typeof value === "string" && value.trim() !== "" &&
      (!Number.isSafeInteger(Number(value)) || parsed < 1)) {
      return err(`${label} must be a positive integer.`, 422);
    }
  }
  const buffer = await file.arrayBuffer();
  let storagePath: string | null = null;
  try {
    const uploaded = await uploadToStorage(
      buffer,
      file.name,
      file.type,
      category,
      entityIdValue,
      altText || file.name,
      user.id,
      accessToken,
      displayOrder,
    );
    storagePath = uploaded.path;
    const record = await insertImageRecord({
      bucket_name: BUCKET,
      storage_path: uploaded.path,
      file_name: uploaded.path.split("/").pop() || file.name,
      mime_type: file.type,
      file_size_bytes: file.size,
      width: width > 0 ? width : null,
      height: height > 0 ? height : null,
      category,
      device_variant: deviceVariant,
      entity_type: entityType || null,
      entity_id: entityIdValue,
      alt_text: altText || null,
      caption: caption || null,
      link_url: linkUrl || null,
      display_order: displayOrder,
      is_public: formData.get("is_public") !== "false",
      is_active: true,
      promo_start_at: promoStart,
      promo_end_at: promoEnd,
      uploaded_by_auth_id: user.id,
    }, accessToken);

    return NextResponse.json(
      { flag: true, success: true, data: record },
      { status: 201 },
    );
  } catch (uploadError) {
    if (storagePath) {
      try {
        await deleteFromStorage(storagePath, accessToken);
      } catch (cleanupError) {
        const cleanupMessage = cleanupError instanceof Error
          ? cleanupError.message
          : "Storage cleanup failed.";
        return err(
          `${uploadError instanceof Error ? uploadError.message : "Upload failed."} Orphan cleanup also failed: ${cleanupMessage}`,
          500,
        );
      }
    }
    return err(
      uploadError instanceof Error ? uploadError.message : "Image upload failed.",
      errorStatus(uploadError),
    );
  }
}
