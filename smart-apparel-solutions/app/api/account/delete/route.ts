import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  authError,
  readJsonBody,
} from "@/lib/auth-http";
import { createSupabaseAnonClient } from "@/lib/supabase-admin";
import {
  createSupabaseServerClient,
  customerSessionFromAuth,
  getAccessTokenAccountKind,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

const MAX_BODY_SIZE = 16 * 1024;
const SUCCESS_MESSAGE =
  "Your account has been deleted. Your order history is preserved, and you can restore your account anytime by verifying your email.";

function hasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    const expectedOrigin = process.env.NEXT_PUBLIC_SITE_URL
      ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin
      : request.nextUrl.origin;
    return new URL(origin).origin === expectedOrigin;
  } catch {
    return false;
  }
}

function isRejectedRpcResult(value: unknown): boolean {
  if (value === false) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return result.success === false || result.deleted === false;
}

async function clearSupabaseCookies(): Promise<void> {
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (name.startsWith("sb-")) cookieStore.delete(name);
  }
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return authError("Invalid request origin.", 403);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return authError("Request body is too large.", 413);
  }

  const parsed = await readJsonBody(request);
  if ("error" in parsed && typeof parsed.error === "string") {
    return authError(parsed.error, 400);
  }

  const currentPassword =
    typeof parsed.body.currentPassword === "string"
      ? parsed.body.currentPassword
      : "";
  const rawReason = parsed.body.reason;
  if (
    !currentPassword ||
    (rawReason !== undefined &&
      rawReason !== null &&
      typeof rawReason !== "string")
  ) {
    return authError("Current password is required.", 400);
  }
  const reason =
    typeof rawReason === "string" ? rawReason.trim().slice(0, 500) || null : null;

  const supabaseConfigured = isSupabaseConfigured();
  if (!supabaseConfigured) {
    console.error("[account/delete] Supabase configuration is incomplete", {
      supabaseConfigured,
    });
    return authError("Account deletion is temporarily unavailable.", 503);
  }

  try {
    const userSupabase = await createSupabaseServerClient();
    const [
      { data: userData, error: userError },
      { data: sessionData, error: sessionError },
    ] = await Promise.all([
      userSupabase.auth.getUser(),
      userSupabase.auth.getSession(),
    ]);
    const user = userData.user;
    const session = sessionData.session;
    if (
      userError ||
      sessionError ||
      !user ||
      !session ||
      !user.email ||
      getAccessTokenAccountKind(session.access_token) !== "customer"
    ) {
      return authError("A verified active customer session is required.", 401);
    }

    const customer = await customerSessionFromAuth(user, session);
    if (!customer || customer.id !== user.id) {
      return authError("A verified active customer session is required.", 401);
    }

    const anonSupabase = createSupabaseAnonClient();
    const { data: verifiedPassword, error: passwordError } =
      await anonSupabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
    if (
      passwordError ||
      !verifiedPassword.user ||
      verifiedPassword.user.id !== user.id ||
      !verifiedPassword.session
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_PASSWORD",
          message: "Current password is incorrect.",
        },
        { status: 400 },
      );
    }
    const { error: verificationSignOutError } =
      await anonSupabase.auth.signOut({ scope: "local" });
    if (verificationSignOutError) {
      console.error("[account/delete] Password verification session cleanup failed", {
        code: verificationSignOutError.code ?? "UNKNOWN",
      });
      return authError(
        "Unable to securely verify your password right now. Please try again.",
        503,
      );
    }

    const { data: deleteResult, error: deleteError } =
      await userSupabase.rpc("soft_delete_customer_account", {
        p_reason: reason,
      });
    if (deleteError || isRejectedRpcResult(deleteResult)) {
      console.error("[account/delete] Soft-delete RPC failed", {
        code: deleteError?.code ?? "RPC_REJECTED",
      });
      return authError(
        "Unable to delete your account right now. Please try again or contact support.",
        500,
      );
    }

    let finalizationFailed = false;
    try {
      const { error } = await userSupabase.auth.updateUser({
        password: `${randomBytes(32).toString("hex")}Aa1!`,
      });
      if (error) {
        finalizationFailed = true;
        console.error("[account/delete] Password invalidation failed", {
          code: error.code ?? "UNKNOWN",
        });
      }
    } catch (error) {
      finalizationFailed = true;
      console.error("[account/delete] Password invalidation failed", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
    }

    try {
      const { error } = await userSupabase.auth.signOut({ scope: "global" });
      if (error) {
        finalizationFailed = true;
        console.error("[account/delete] Global session revocation failed", {
          code: error.code ?? "UNKNOWN",
        });
      }
    } catch (error) {
      finalizationFailed = true;
      console.error("[account/delete] Global session revocation failed", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
    }

    try {
      const { error } = await userSupabase.auth.signOut({ scope: "local" });
      if (error) {
        finalizationFailed = true;
        console.error("[account/delete] Local session cleanup failed", {
          code: error.code ?? "UNKNOWN",
        });
      }
    } catch (error) {
      finalizationFailed = true;
      console.error("[account/delete] Local session cleanup failed", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
    }

    await clearSupabaseCookies();
    if (finalizationFailed) {
      return authError(
        "Your account was marked for deletion, but secure sign-out could not be completed. Please contact support.",
        500,
      );
    }

    return NextResponse.json({ success: true, message: SUCCESS_MESSAGE });
  } catch (error) {
    console.error("[account/delete] Request failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return authError(
      "Unable to delete your account right now. Please try again or contact support.",
      500,
    );
  }
}
