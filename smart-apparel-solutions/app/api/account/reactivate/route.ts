import { NextRequest, NextResponse } from "next/server";
import { authError, readJsonBody } from "@/lib/auth-http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase-admin";
import {
  createSupabaseServerClient,
  getAccessTokenAccountKind,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

function isRejectedRpcResult(value: unknown): boolean {
  if (value === false) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return result.success === false || result.reactivated === false;
}

export async function POST(request: NextRequest) {
  if (
    !isAllowedRequestOrigin(
      request,
      request.headers.get("origin"),
      process.env.NEXT_PUBLIC_SITE_URL,
    )
  ) {
    return authError("Invalid request origin.", 403);
  }
  if (!isSupabaseConfigured()) {
    return authError("Account recovery is temporarily unavailable.", 503);
  }
  if (!isSupabaseAdminConfigured()) {
    return authError(
      "Account recovery requires a valid Supabase service-role key.",
      503,
    );
  }

  const parsed = await readJsonBody(request);
  if ("error" in parsed && typeof parsed.error === "string") {
    return authError(parsed.error, 400);
  }
  const newPassword =
    typeof parsed.body.newPassword === "string" ? parsed.body.newPassword : "";
  if (newPassword.length < 8 || newPassword.length > 128) {
    return authError("Choose a password between 8 and 128 characters.", 400);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [
      { data: userData, error: userError },
      { data: sessionData, error: sessionError },
    ] = await Promise.all([
      supabase.auth.getUser(),
      supabase.auth.getSession(),
    ]);
    const user = userData.user;
    const email = user?.email;
    if (
      userError ||
      sessionError ||
      !user ||
      !email ||
      !user.email_confirmed_at ||
      !sessionData.session
    ) {
      return authError("A verified account recovery session is required.", 401);
    }

    const admin = createSupabaseAdminClient();
    const { data: customer, error: lookupError } = await admin
      .from("website_customers")
      .select("account_status,deleted_at,full_name,phone")
      .eq("email", email)
      .maybeSingle();

    if (lookupError) {
      console.error("[account/reactivate] Customer lookup failed", {
        code: lookupError.code ?? "UNKNOWN",
      });
      return authError("Unable to verify the customer account.", 502);
    }
    if (!customer) return authError("Customer account not found.", 404);
    if (
      customer.account_status !== "active" &&
      customer.account_status !== "soft_deleted"
    ) {
      return authError("This account cannot be restored in its current status.", 409);
    }
    if (customer.account_status === "active" && customer.deleted_at) {
      return authError(
        "Account recovery is incomplete. Please contact support.",
        409,
      );
    }

    const { error: passwordError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (passwordError) {
      return authError("Unable to update the password. Request a new recovery email.", 400);
    }

    if (customer.account_status === "soft_deleted") {
      const { data: reactivationResult, error: reactivationError } =
        await supabase.rpc("reactivate_soft_deleted_customer", {
          p_full_name:
            typeof customer.full_name === "string" ? customer.full_name : null,
          p_phone: typeof customer.phone === "string" ? customer.phone : null,
        });
      if (reactivationError || isRejectedRpcResult(reactivationResult)) {
        console.error("[account/reactivate] Reactivation RPC failed", {
          code: reactivationError?.code ?? "RPC_REJECTED",
        });
        return authError(
          "Unable to restore the account yet. Please request a new recovery email or contact support.",
          502,
        );
      }
    }

    const { data: refreshedSession, error: refreshError } =
      await supabase.auth.refreshSession();
    if (
      refreshError ||
      !refreshedSession.session ||
      getAccessTokenAccountKind(refreshedSession.session.access_token) !== "customer"
    ) {
      console.error("[account/reactivate] Refreshed customer session is unavailable", {
        code: refreshError?.code ?? "INVALID_ACCOUNT_CLAIM",
      });
      return authError(
        "The password was updated, but account access could not be restored. Please contact support.",
        503,
      );
    }

    return NextResponse.json({
      success: true,
      message:
        customer.account_status === "soft_deleted"
          ? "Account restored. You can now sign in with your new password."
          : "Password updated. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("[account/reactivate] Account recovery failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return authError("Unable to complete account recovery right now.", 500);
  }
}
