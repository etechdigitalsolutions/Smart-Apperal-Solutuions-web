import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase-server";
import {
  deleteFromStorage,
  deleteImageRecord,
  fetchImageRecord,
  SupabaseImageError,
  updateImageRecord,
  uploadToStorage,
  validateImageFile,
} from "@/lib/supabase-storage";
import type { ImageRecord } from "@/types/images";

type RouteContext = { params: Promise<{ id: string }> };
type Caller = {
  user: { id: string; app_metadata: Record<string, unknown> };
  accessToken: string;
};

const STAFF_METADATA_FIELDS = new Set([
  "alt_text",
  "caption",
  "link_url",
  "display_order",
  "device_variant",
  "is_active",
  "promo_start_at",
  "promo_end_at",
]);

function err(message: string, status = 400) {
  return NextResponse.json({ flag: false, success: false, message }, { status });
}

function errorStatus(error: unknown): number {
  return error instanceof SupabaseImageError ? error.status : 500;
}

async function getCaller(): Promise<Caller | null> {
  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  if (error || !userData.user || !sessionData.session) return null;
  return { user: userData.user, accessToken: sessionData.session.access_token };
}

function isStaff(caller: Caller): boolean {
  return caller.user.app_metadata?.account_kind === "staff";
}

function isOwnAvatar(caller: Caller, record: ImageRecord): boolean {
  return record.category === "user_avatar" &&
    record.uploaded_by_auth_id === caller.user.id &&
    record.storage_path.startsWith(`avatars/${caller.user.id}/`);
}

function validDate(value: unknown): value is string | null {
  return value === null ||
    (typeof value === "string" && !Number.isNaN(Date.parse(value)));
}

export async function GET(_request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const { id } = await context.params;
  try {
    const caller = await getCaller();
    const record = await fetchImageRecord(id, caller?.accessToken);
    if (!record) return err("Image not found.", 404);
    return NextResponse.json({ flag: true, success: true, data: record });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Unable to load image.", errorStatus(error));
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const caller = await getCaller();
  if (!caller) return err("Authentication required.", 401);
  if (!isStaff(caller)) return err("Staff access required.", 403);

  const { id } = await context.params;
  try {
    const existing = await fetchImageRecord(id, caller.accessToken);
    if (!existing) return err("Image not found.", 404);

    let body: Record<string, unknown>;
    try {
      body = await request.json() as Record<string, unknown>;
    } catch {
      return err("Invalid JSON body.");
    }

    const patch: Partial<ImageRecord> = {};
    for (const [key, value] of Object.entries(body)) {
      if (!STAFF_METADATA_FIELDS.has(key)) {
        return err(`Field "${key}" cannot be updated.`);
      }
      if (key === "display_order") {
        if (!Number.isSafeInteger(value) || Number(value) < 0) {
          return err("Display order must be a non-negative integer.", 422);
        }
        patch.display_order = Number(value);
      } else if (key === "is_active") {
        if (typeof value !== "boolean") return err("is_active must be a boolean.", 422);
        patch.is_active = value;
      } else if (key === "device_variant") {
        if (value !== "all" && value !== "desktop" && value !== "mobile") {
          return err("device_variant must be all, desktop or mobile.", 422);
        }
        patch.device_variant = value;
      } else if (key === "promo_start_at" || key === "promo_end_at") {
        if (!validDate(value)) return err(`${key} must be a valid ISO date or null.`, 422);
        patch[key] = value;
      } else if (value !== null && typeof value !== "string") {
        return err(`${key} must be a string or null.`, 422);
      } else if (key === "alt_text") {
        patch.alt_text = value as string | null;
      } else if (key === "caption") {
        patch.caption = value as string | null;
      } else if (key === "link_url") {
        patch.link_url = value as string | null;
      }
    }

    const nextStart = patch.promo_start_at === undefined
      ? existing.promo_start_at
      : patch.promo_start_at;
    const nextEnd = patch.promo_end_at === undefined
      ? existing.promo_end_at
      : patch.promo_end_at;
    if (nextStart && nextEnd && Date.parse(nextEnd) <= Date.parse(nextStart)) {
      return err("Promotion end must be later than its start.", 422);
    }
    const updated = await updateImageRecord(id, patch, caller.accessToken);
    return NextResponse.json({ flag: true, success: true, data: updated });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Image metadata update failed.", errorStatus(error));
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const caller = await getCaller();
  if (!caller) return err("Authentication required.", 401);

  const { id } = await context.params;
  try {
    const record = await fetchImageRecord(id, caller.accessToken);
    if (!record) return err("Image not found.", 404);
    if (!isStaff(caller) && !isOwnAvatar(caller, record)) {
      return err("Only staff or the owner of an avatar may delete it.", 403);
    }

    await deleteImageRecord(id, caller.accessToken);
    try {
      await deleteFromStorage(record.storage_path, caller.accessToken);
    } catch (storageError) {
      return err(
        `Image metadata was deleted, but its storage object could not be removed: ${
          storageError instanceof Error ? storageError.message : "Storage delete failed."
        }`,
        errorStatus(storageError),
      );
    }
    return NextResponse.json({
      flag: true,
      success: true,
      data: { deleted: true },
      message: "Image deleted.",
    });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Image deletion failed.", errorStatus(error));
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const caller = await getCaller();
  if (!caller) return err("Authentication required.", 401);

  const { id } = await context.params;
  let uploadedPath: string | null = null;
  try {
    const existing = await fetchImageRecord(id, caller.accessToken);
    if (!existing) return err("Image not found.", 404);
    if (!isStaff(caller) && !isOwnAvatar(caller, existing)) {
      return err("Only staff or the owner of an avatar may replace it.", 403);
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return err("Expected multipart/form-data.");
    }
    const file = formData.get("file");
    if (!(file instanceof File)) return err("No file provided.");
    const validation = validateImageFile(file.type, file.size);
    if (!validation.valid) return err(validation.reason, 422);

    const widthValue = Number(formData.get("width"));
    const heightValue = Number(formData.get("height"));
    const uploaded = await uploadToStorage(
      await file.arrayBuffer(),
      file.name,
      file.type,
      existing.category,
      existing.entity_id,
      existing.alt_text || file.name,
      caller.user.id,
      caller.accessToken,
      existing.display_order,
    );
    uploadedPath = uploaded.path;
    const updated = await updateImageRecord(id, {
      storage_path: uploaded.path,
      file_name: uploaded.path.split("/").pop() || file.name,
      mime_type: file.type,
      file_size_bytes: file.size,
      width: Number.isSafeInteger(widthValue) && widthValue > 0 ? widthValue : null,
      height: Number.isSafeInteger(heightValue) && heightValue > 0 ? heightValue : null,
    }, caller.accessToken);
    uploadedPath = null;

    try {
      await deleteFromStorage(existing.storage_path, caller.accessToken);
    } catch (storageError) {
      return NextResponse.json({
        flag: true,
        success: true,
        data: updated,
        warning: `Image was replaced, but the previous storage object could not be removed: ${
          storageError instanceof Error ? storageError.message : "Storage delete failed."
        }`,
      });
    }
    return NextResponse.json({ flag: true, success: true, data: updated });
  } catch (error) {
    if (uploadedPath) {
      try {
        await deleteFromStorage(uploadedPath, caller.accessToken);
      } catch (cleanupError) {
        return err(
          `${error instanceof Error ? error.message : "Image replacement failed."} Cleanup of the new object also failed: ${
            cleanupError instanceof Error ? cleanupError.message : "Storage cleanup failed."
          }`,
          500,
        );
      }
    }
    return err(error instanceof Error ? error.message : "Image replacement failed.", errorStatus(error));
  }
}
