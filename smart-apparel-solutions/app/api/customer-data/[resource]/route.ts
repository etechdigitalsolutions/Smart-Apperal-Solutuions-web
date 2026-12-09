import { NextRequest, NextResponse } from "next/server";
import {
  getCustomerSessionResult,
  isSupabaseConfigured,
  supabaseFetch,
} from "@/lib/supabase-server";

const CUSTOMER_TABLES = new Set([
  "carts",
  "cart_items",
  "customer_wishlist_items",
  "customer_addresses",
  "website_customers",
  "customer_preferences",
]);
const MAX_BODY_SIZE = 16 * 1024;
type CustomerMethod = "GET" | "POST" | "PATCH" | "DELETE";

function getAllowedOrigins(request: NextRequest): Set<string> {
  const origins = new Set([request.nextUrl.origin]);
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    .trim();
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim();

  if (forwardedHost && forwardedProtocol) {
    try {
      origins.add(new URL(`${forwardedProtocol}://${forwardedHost}`).origin);
    } catch {
      // Ignore malformed proxy headers; the direct request origin remains available.
    }
  }

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (configuredAppUrl) {
    try {
      const configuredOrigin = new URL(configuredAppUrl).origin;
      if (
        process.env.NODE_ENV !== "production" ||
        !new URL(configuredOrigin).hostname.match(/^(localhost|127\.0\.0\.1)$/)
      ) {
        origins.add(configuredOrigin);
      }
    } catch {
      // Ignore malformed optional configuration.
    }
  }

  return origins;
}

function isAllowedOrigin(request: NextRequest, origin: string): boolean {
  try {
    return getAllowedOrigins(request).has(new URL(origin).origin);
  } catch {
    return false;
  }
}

function validateProfileUpdate(
  record: Record<string, unknown>,
): string | null {
  const allowedFields = new Set(["full_name", "phone"]);
  const invalidField = Object.keys(record).find(
    (field) => !allowedFields.has(field),
  );
  if (invalidField) {
    return `The ${invalidField} field cannot be changed here.`;
  }
  if (Object.keys(record).length === 0) {
    return "Provide at least one profile field to update.";
  }

  if (record.full_name !== undefined) {
    if (typeof record.full_name !== "string") {
      return "Full name must be a string.";
    }
    const fullName = record.full_name.trim();
    if (
      fullName.length < 2 ||
      fullName.length > 120 ||
      /[\u0000-\u001f\u007f]/.test(fullName)
    ) {
      return "Full name must be between 2 and 120 characters.";
    }
    record.full_name = fullName;
  }

  if (record.phone !== undefined) {
    if (typeof record.phone !== "string") {
      return "Phone number must be a string.";
    }
    const phone = record.phone.trim();
    const digitCount = (phone.match(/\d/g) ?? []).length;
    if (
      phone.length > 32 ||
      (phone !== "" &&
        (digitCount < 7 ||
          digitCount > 15 ||
          !/^[+0-9\s().-]+$/.test(phone)))
    ) {
      return "Enter a valid phone number.";
    }
    record.phone = phone;
  }

  return null;
}

async function handleCustomerRequest(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
  method: CustomerMethod,
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const { resource } = await context.params;
  if (!CUSTOMER_TABLES.has(resource)) {
    return NextResponse.json(
      { success: false, message: "Unsupported customer resource." },
      { status: 404 },
    );
  }

  let sessionResult: Awaited<ReturnType<typeof getCustomerSessionResult>>;
  try {
    sessionResult = await getCustomerSessionResult();
  } catch (error) {
    console.error("[customer-data] Customer authentication lookup failed", {
      method,
      resource,
      error: error instanceof Error ? error.message : "Unknown authentication error",
    });
    return NextResponse.json(
      { success: false, message: "Unable to verify the customer session." },
      { status: 500 },
    );
  }
  if (!sessionResult.authenticated) {
    return NextResponse.json(
      { success: false, message: "A valid customer session is required." },
      { status: 401 },
    );
  }
  const customer = sessionResult.customer;
  if (!customer) {
    return NextResponse.json(
      { success: false, message: "A customer account is required." },
      { status: 403 },
    );
  }

  const origin = request.headers.get("origin");
  if (method !== "GET" && origin && !isAllowedOrigin(request, origin)) {
    return NextResponse.json(
      { success: false, message: "Cross-origin customer requests are not allowed." },
      { status: 403 },
    );
  }

  const params = new URLSearchParams(request.nextUrl.searchParams);
  const ownsCustomerId = resource !== "cart_items";
  if (ownsCustomerId) {
    const requestedCustomerId = params.get("website_customer_id");
    if (
      requestedCustomerId &&
      requestedCustomerId !== `eq.${customer.customerId}`
    ) {
      return NextResponse.json(
        { success: false, message: "Customers can only access their own profile." },
        { status: 403 },
      );
    }
    params.set("website_customer_id", `eq.${customer.customerId}`);
  }

  let body: string | undefined;
  if (method === "POST" || method === "PATCH") {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_SIZE) {
      return NextResponse.json(
        { success: false, message: "Request body is too large." },
        { status: 413 },
      );
    }
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { success: false, message: "Invalid request body." },
          { status: 400 },
        );
      }
      const record = parsed as Record<string, unknown>;
      if (resource === "website_customers" && method === "PATCH") {
        const validationError = validateProfileUpdate(record);
        if (validationError) {
          return NextResponse.json(
            { success: false, message: validationError },
            { status: 400 },
          );
        }
      }
      if (
        ownsCustomerId &&
        record.website_customer_id !== undefined &&
        String(record.website_customer_id) !== customer.customerId
      ) {
        return NextResponse.json(
          { success: false, message: "Customer ID does not match the signed-in account." },
          { status: 403 },
        );
      }
      if (ownsCustomerId && !(resource === "website_customers" && method === "PATCH")) {
        record.website_customer_id = customer.customerId;
      }
      body = JSON.stringify(record);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body." },
        { status: 400 },
      );
    }
  }

  const headers = new Headers();
  if (method === "POST") {
    headers.set(
      "Prefer",
      params.has("on_conflict")
        ? "resolution=merge-duplicates,return=representation"
        : "return=representation",
    );
  } else if (method === "PATCH") {
    headers.set("Prefer", "return=representation");
  }
  let upstream: Response;
  try {
    upstream = await supabaseFetch(
      `/${resource}${params.toString() ? `?${params}` : ""}`,
      {
        method,
        body,
        headers,
      },
      customer.accessToken,
    );
  } catch (error) {
    console.error("[customer-data] Supabase request failed", {
      method,
      resource,
      error: error instanceof Error ? error.message : "Unknown fetch error",
    });
    return NextResponse.json(
      { success: false, message: "Unable to reach the customer database." },
      { status: 500 },
    );
  }
  let text: string;
  try {
    text = await upstream.text();
  } catch (error) {
    console.error("[customer-data] Unable to read Supabase response", {
      method,
      resource,
      status: upstream.status,
      error: error instanceof Error ? error.message : "Unknown response error",
    });
    return NextResponse.json(
      { success: false, message: "Unable to read the customer database response." },
      { status: 500 },
    );
  }
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (
    upstream.ok &&
    resource === "website_customers" &&
    method === "PATCH" &&
    Array.isArray(data) &&
    data.length === 0
  ) {
    return NextResponse.json(
      { success: false, message: "Customer profile not found.", data: [] },
      { status: 404 },
    );
  }

  if (!upstream.ok) {
    const errorData =
      data && typeof data === "object"
        ? (data as Record<string, unknown>)
        : null;
    const message =
      typeof errorData?.message === "string"
        ? errorData.message
        : typeof data === "string"
          ? data
          : `Customer database request failed (${upstream.status}).`;
    console.error("[customer-data] Supabase rejected request", {
      method,
      resource,
      status: upstream.status,
      code:
        typeof errorData?.code === "string" ? errorData.code : undefined,
      message,
      details:
        typeof errorData?.details === "string" ? errorData.details : undefined,
      hint: typeof errorData?.hint === "string" ? errorData.hint : undefined,
    });
    return NextResponse.json(
      { success: false, message, data },
      { status: upstream.status },
    );
  }

  if (upstream.status === 204) {
    return NextResponse.json({ success: true, data: null });
  }

  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  return NextResponse.json(
    { success: true, data },
    { status: upstream.status },
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  return handleCustomerRequest(request, context, "GET");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  return handleCustomerRequest(request, context, "POST");
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  return handleCustomerRequest(request, context, "PATCH");
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  return handleCustomerRequest(request, context, "DELETE");
}
