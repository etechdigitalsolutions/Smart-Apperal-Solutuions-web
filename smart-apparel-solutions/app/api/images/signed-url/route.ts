import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase-server";
import { createInquirySignedUrl } from "@/lib/supabase-storage";

function err(message: string, status = 400) {
  return NextResponse.json({ flag: false, success: false, message }, { status });
}

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const path = request.nextUrl.searchParams.get("path")?.trim() || "";
  if (!path || path.startsWith("/") || path.includes("\\") ||
    path.split("/").some((segment) => !segment || segment === "." || segment === "..")) {
    return err("A valid inquiry image path is required.");
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  const user = userData.user;
  const token = sessionData.session?.access_token;
  if (error || !user || !token) return err("Authentication required.", 401);

  const staff = user.app_metadata?.account_kind === "staff";
  if (!staff && path.split("/")[0] !== user.id) {
    return err("You may only access your own inquiry images.", 403);
  }
  try {
    const signedUrl = await createInquirySignedUrl(path, token);
    return NextResponse.json({
      flag: true,
      success: true,
      data: { signed_url: signedUrl },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to sign inquiry image URL.";
    return err(message, 500);
  }
}
