import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

const INQUIRY_STATUSES = new Set(["Pending", "In Progress", "Completed", "Rejected"]);
const MAX_BODY_SIZE = 16 * 1024;
type RouteContext = { params: Promise<{ id: string }> };

function error(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) return error("Inquiry management is unavailable.", 503);

  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error: userError }, { data: sessionData, error: sessionError }] =
    await Promise.all([supabase.auth.getUser(), supabase.auth.getSession()]);
  if (
    userError ||
    sessionError ||
    !userData.user ||
    !sessionData.session?.access_token
  ) {
    return error("Sign in to update inquiries.", 401);
  }
  if (userData.user.app_metadata?.account_kind !== "staff") {
    return error("Staff access is required.", 403);
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_SIZE) {
    return error("Request body is too large.", 413);
  }

  let input: unknown;
  try {
    input = JSON.parse(rawBody);
  } catch {
    return error("Invalid inquiry update.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return error("Invalid inquiry update.", 400);
  }

  const body = input as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === "status") {
      if (typeof value !== "string" || !INQUIRY_STATUSES.has(value)) {
        return error("Choose a valid inquiry status.", 400);
      }
      patch.status = value;
    } else if (key === "admin_notes") {
      if (value !== null && typeof value !== "string") {
        return error("Admin notes must be text.", 400);
      }
      if (typeof value === "string" && value.length > 5000) {
        return error("Admin notes must be 5,000 characters or fewer.", 400);
      }
      patch.admin_notes = value;
    } else {
      return error("That inquiry field cannot be updated.", 400);
    }
  }
  if (!Object.keys(patch).length) return error("Provide an inquiry update.", 400);

  const { id } = await context.params;
  const query = new URLSearchParams({
    inquiry_id: `eq.${id}`,
    select: "*",
  });
  let upstream: Response;
  try {
    upstream = await supabaseFetch(
      `/inquiries?${query}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(patch),
      },
      sessionData.session.access_token,
    );
  } catch {
    return error("Unable to update the inquiry right now.", 502);
  }
  const text = await upstream.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }
  if (!upstream.ok) {
    const record = Array.isArray(data) ? data[0] : data;
    const code = record && typeof record === "object" && "code" in record
      ? String(record.code)
      : undefined;
    console.error("[inquiries] Staff inquiry update failed", {
      status: upstream.status,
      code,
    });
    return error("Unable to update the inquiry right now.", 502);
  }
  if (Array.isArray(data) && data.length === 0) {
    return error("Inquiry not found.", 404);
  }
  return NextResponse.json({ success: true, data: Array.isArray(data) ? data[0] : data });
}
