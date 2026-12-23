import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/auth-http";
import {
  getCustomerSessionResult,
  isSupabaseConfigured,
  supabaseFetch,
  type CustomerSession,
} from "@/lib/supabase-server";

const MAX_BODY_SIZE = 16 * 1024;
const MAX_CREDIT_LIMIT = 9_999_999_999.99;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIVE_STATUSES = "in.(Pending,Under Review)";

type CustomerAccess =
  | { customer: CustomerSession }
  | { response: NextResponse };

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function recordFrom(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return recordFrom(value[0]);
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function rowsFrom(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (row): row is Record<string, unknown> =>
          Boolean(row) && typeof row === "object" && !Array.isArray(row),
      )
    : [];
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function logDatabaseFailure(action: string, response: Response, payload: unknown) {
  const record = recordFrom(payload);
  console.error("[credit-applications] Supabase request failed", {
    action,
    status: response.status,
    code: typeof record?.code === "string" ? record.code : undefined,
  });
}

function validateOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const allowed = new Set([request.nextUrl.origin]);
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
      allowed.add(new URL(`${forwardedProtocol}://${forwardedHost}`).origin);
    } catch {
      return false;
    }
  }

  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  if (configuredOrigin) {
    try {
      const appOrigin = new URL(configuredOrigin).origin;
      if (
        process.env.NODE_ENV !== "production" ||
        !/^(localhost|127\.0\.0\.1)$/.test(new URL(appOrigin).hostname)
      ) {
        allowed.add(appOrigin);
      }
    } catch {
      return false;
    }
  }

  try {
    return allowed.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

async function requireCustomer(): Promise<CustomerAccess> {
  if (!isSupabaseConfigured()) {
    return { response: jsonError("Credit applications are unavailable.", 503) };
  }

  try {
    const result = await getCustomerSessionResult();
    if (!result.authenticated) {
      return {
        response: jsonError("Please sign in to access credit applications.", 401),
      };
    }
    if (!result.customer) {
      return {
        response: jsonError(
          "A verified customer account is required for credit applications.",
          403,
        ),
      };
    }
    return { customer: result.customer };
  } catch (error) {
    console.error("[credit-applications] Customer authentication lookup failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      response: jsonError("Unable to verify your sign-in. Please try again.", 500),
    };
  }
}

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string): boolean {
  const digits = value.match(/\d/g)?.length ?? 0;
  return (
    value.length <= 32 &&
    digits >= 7 &&
    digits <= 15 &&
    /^[+0-9\s().-]+$/.test(value)
  );
}

function stringField(
  body: Record<string, unknown>,
  key: string,
): string {
  return typeof body[key] === "string" ? body[key].trim() : "";
}

function optionalField(value: string): string | null {
  return value || null;
}

export async function GET(request: NextRequest) {
  const access = await requireCustomer();
  if ("response" in access) return access.response;

  const applicationId = request.nextUrl.searchParams.get("id");
  if (applicationId && !UUID_PATTERN.test(applicationId)) {
    return jsonError("Invalid application ID.", 400);
  }

  const params = new URLSearchParams({
    select: "*",
    website_customer_id: `eq.${access.customer.customerId}`,
    order: "created_at.desc",
    limit: applicationId ? "1" : "100",
  });
  if (applicationId) params.set("application_id", `eq.${applicationId}`);

  try {
    const response = await supabaseFetch(
      `/credit_applications?${params}`,
      {},
      access.customer.accessToken,
    );
    const payload = await readJson(response);
    if (!response.ok) {
      logDatabaseFailure("list applications", response, payload);
      return jsonError("Unable to load your credit applications right now.", 502);
    }

    const applications = rowsFrom(payload);
    if (applicationId) {
      const application = applications[0];
      return application
        ? NextResponse.json({ success: true, data: application })
        : jsonError("Credit application not found.", 404);
    }
    return NextResponse.json({ success: true, data: applications });
  } catch {
    console.error("[credit-applications] Application lookup request failed.");
    return jsonError("Unable to load your credit applications right now.", 502);
  }
}

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return jsonError("Application details are too large.", 413);
  }

  const access = await requireCustomer();
  if ("response" in access) return access.response;
  if (!isValidEmail(access.customer.email)) {
    return jsonError("A valid email address is required on your customer account.", 400);
  }

  const parsed = await readJsonBody(request);
  if ("error" in parsed && typeof parsed.error === "string") {
    return jsonError(parsed.error, 400);
  }

  const amountText =
    typeof parsed.body.requestedCreditLimit === "number"
      ? String(parsed.body.requestedCreditLimit)
      : stringField(parsed.body, "requestedCreditLimit");
  const requestedCreditLimit = Number(amountText);
  const businessName = stringField(parsed.body, "businessName");
  const registrationNumber = stringField(
    parsed.body,
    "businessRegistrationNumber",
  );
  const contactPerson = stringField(parsed.body, "contactPerson");
  const contactNumber = stringField(parsed.body, "contactNumber");
  const businessAddress = stringField(parsed.body, "businessAddress");
  const reason = stringField(parsed.body, "reason");
  const additionalInformation = stringField(
    parsed.body,
    "additionalInformation",
  );

  if (
    !/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText) ||
    !Number.isFinite(requestedCreditLimit) ||
    requestedCreditLimit <= 0 ||
    requestedCreditLimit > MAX_CREDIT_LIMIT ||
    businessName.length > 160 ||
    registrationNumber.length > 80 ||
    contactPerson.length < 2 ||
    contactPerson.length > 120 ||
    !isValidPhone(contactNumber) ||
    businessAddress.length < 8 ||
    businessAddress.length > 500 ||
    reason.length < 10 ||
    reason.length > 2000 ||
    additionalInformation.length > 3000
  ) {
    return jsonError("Please check the application details and try again.", 400);
  }

  const customerId = access.customer.customerId;
  const accessToken = access.customer.accessToken;
  const activeApplicationsQuery = new URLSearchParams({
    select: "application_id",
    website_customer_id: `eq.${customerId}`,
    status: ACTIVE_STATUSES,
    limit: "1",
  });

  try {
    const activeResponse = await supabaseFetch(
      `/credit_applications?${activeApplicationsQuery}`,
      {},
      accessToken,
    );
    const activePayload = await readJson(activeResponse);
    if (!activeResponse.ok) {
      logDatabaseFailure("check active application", activeResponse, activePayload);
      return jsonError("Unable to submit your application right now.", 502);
    }
    if (rowsFrom(activePayload).length) {
      return jsonError(
        "You already have a pending credit application. You can apply again after it has been reviewed.",
        409,
      );
    }

    const insertResponse = await supabaseFetch(
      "/credit_applications",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          website_customer_id: customerId,
          requested_credit_limit: requestedCreditLimit,
          business_name: optionalField(businessName),
          business_registration_number: optionalField(registrationNumber),
          contact_person: contactPerson,
          contact_number: contactNumber,
          email: access.customer.email,
          business_address: businessAddress,
          reason,
          additional_information: optionalField(additionalInformation),
          status: "Pending",
        }),
      },
      accessToken,
    );
    const insertPayload = await readJson(insertResponse);
    if (!insertResponse.ok) {
      const errorCode = recordFrom(insertPayload)?.code;
      logDatabaseFailure("create application", insertResponse, insertPayload);
      if (errorCode === "23505") {
        return jsonError(
          "You already have a pending credit application. You can apply again after it has been reviewed.",
          409,
        );
      }
      return jsonError("Unable to submit your application right now.", 502);
    }

    const application = recordFrom(insertPayload);
    if (!application) {
      console.error("[credit-applications] Application insert returned no record.");
      return jsonError("Unable to confirm your application. Please try again.", 502);
    }
    return NextResponse.json(
      { success: true, data: application },
      { status: 201 },
    );
  } catch {
    console.error("[credit-applications] Application submission request failed.");
    return jsonError("Unable to submit your application right now.", 502);
  }
}
