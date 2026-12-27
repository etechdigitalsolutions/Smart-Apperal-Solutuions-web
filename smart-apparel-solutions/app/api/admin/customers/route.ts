import { NextRequest, NextResponse } from "next/server";
import {
  CUSTOMER_PASSWORD_RESET_REDIRECT,
  customerSiteUrl,
  readJsonBody,
} from "@/lib/auth-http";
import { isAllowedRequestOrigin } from "@/lib/request-origin";
import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase-admin";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

const CUSTOMER_FIELDS =
  "website_customer_id,full_name,email,account_status,deleted_at,email_verified_at";

function error(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function customerListingError(diagnostic: string) {
  return NextResponse.json(
    {
      success: false,
      message: "Unable to load customer accounts.",
      ...(process.env.NODE_ENV === "production" ? {} : { diagnostic }),
    },
    { status: 502 },
  );
}

async function getStaffStatus(): Promise<"staff" | "unauthenticated" | "forbidden"> {
  const supabase = await createSupabaseServerClient();
  const [
    { data: userData, error: userError },
    { data: sessionData, error: sessionError },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);

  if (
    userError ||
    sessionError ||
    !userData.user ||
    !sessionData.session
  ) {
    return "unauthenticated";
  }
  return userData.user.app_metadata?.account_kind === "staff"
    ? "staff"
    : "forbidden";
}

export async function GET() {
  if (!isSupabaseConfigured()) return error("Customer management is unavailable.", 503);
  if (!isSupabaseAdminConfigured()) {
    return error(
      "Set SUPABASE_SERVICE_ROLE_KEY to a valid Supabase service-role key to enable customer management.",
      503,
    );
  }

  let staffStatus: Awaited<ReturnType<typeof getStaffStatus>>;
  try {
    staffStatus = await getStaffStatus();
  } catch (authError) {
    console.error("[admin/customers] Staff authentication failed", {
      errorType: authError instanceof Error ? authError.name : "UnknownError",
    });
    return error("Unable to verify staff access.", 500);
  }
  if (staffStatus === "unauthenticated") return error("Staff sign-in is required.", 401);
  if (staffStatus !== "staff") return error("Staff access is required.", 403);

  try {
    const { data, error: queryError } = await createSupabaseAdminClient()
      .from("website_customers")
      .select(CUSTOMER_FIELDS)
      .in("account_status", ["active", "soft_deleted"])
      .order("deleted_at", { ascending: false, nullsFirst: false })
      .limit(500);

    if (queryError) {
      console.error("[admin/customers] Customer listing failed", {
        code: queryError.code ?? "UNKNOWN",
      });
      return customerListingError(queryError.code ?? "UNKNOWN");
    }

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (queryError) {
    console.error("[admin/customers] Customer listing failed", {
      errorType: queryError instanceof Error ? queryError.name : "UnknownError",
    });
    return customerListingError(
      queryError instanceof Error ? queryError.name : "UNKNOWN",
    );
  }
}

export async function POST(request: NextRequest) {
  if (
    !isAllowedRequestOrigin(
      request,
      request.headers.get("origin"),
      process.env.NEXT_PUBLIC_SITE_URL,
    )
  ) {
    return error("Invalid request origin.", 403);
  }
  if (!isSupabaseConfigured()) return error("Customer management is unavailable.", 503);
  if (!isSupabaseAdminConfigured()) {
    return error(
      "Set SUPABASE_SERVICE_ROLE_KEY to a valid Supabase service-role key to enable customer management.",
      503,
    );
  }

  let staffStatus: Awaited<ReturnType<typeof getStaffStatus>>;
  try {
    staffStatus = await getStaffStatus();
  } catch (authError) {
    console.error("[admin/customers] Staff authentication failed", {
      errorType: authError instanceof Error ? authError.name : "UnknownError",
    });
    return error("Unable to verify staff access.", 500);
  }
  if (staffStatus === "unauthenticated") return error("Staff sign-in is required.", 401);
  if (staffStatus !== "staff") return error("Staff access is required.", 403);

  const parsed = await readJsonBody(request);
  if ("error" in parsed && typeof parsed.error === "string") {
    return error(parsed.error, 400);
  }
  const customerId = parsed.body.website_customer_id;
  if (
    typeof customerId !== "string" ||
    !customerId.trim() ||
    customerId.length > 100
  ) {
    return error("Choose a valid customer account.", 400);
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: customer, error: customerError } = await admin
      .from("website_customers")
      .select("website_customer_id,email,account_status,email_verified_at")
      .eq("website_customer_id", customerId.trim())
      .maybeSingle();

    if (customerError) {
      console.error("[admin/customers] Customer lookup failed", {
        code: customerError.code ?? "UNKNOWN",
      });
      return error("Unable to verify the customer account.", 502);
    }
    if (!customer) return error("Customer account not found.", 404);
    if (!["active", "soft_deleted"].includes(customer.account_status)) {
      return error("This account cannot be restored in its current status.", 409);
    }
    const email = customer.email;
    if (typeof email !== "string" || !email || !customer.email_verified_at) {
      return error("A verified email address is required for account recovery.", 409);
    }

    const { error: recoveryError } =
      await createSupabaseAnonClient().auth.resetPasswordForEmail(
        email,
        {
          redirectTo: customerSiteUrl(
            request,
            CUSTOMER_PASSWORD_RESET_REDIRECT,
          ),
        },
      );

    if (recoveryError) {
      console.error("[admin/customers] Recovery email request failed", {
        code: recoveryError.code ?? "UNKNOWN",
      });
      return error("Unable to send the account recovery email.", 502);
    }

    return NextResponse.json({
      success: true,
      message:
        customer.account_status === "soft_deleted"
          ? "Recovery email sent. The account will reactivate after the customer verifies the email and sets a new password."
          : "Password reset email sent.",
    });
  } catch (recoveryError) {
    console.error("[admin/customers] Recovery email request failed", {
      errorType: recoveryError instanceof Error ? recoveryError.name : "UnknownError",
    });
    return error("Unable to send the account recovery email.", 502);
  }
}
