import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  customerSessionFromAuth,
  createSupabaseServerClient,
  getCustomerSessionResult,
  isSupabaseConfigured,
  supabaseFetch,
} from "@/lib/supabase-server";
import {
  deleteInquiryImage,
  getInquiryStoragePath,
  uploadInquiryImage,
} from "@/lib/supabase-storage";

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_REQUEST_SIZE = 27 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAHAMU_INQUIRY_TYPE = "Mahamu Workshop Inquiry";
const ALLOWED_INQUIRY_TYPES = new Set([
  "General",
  "Service & Repair",
  MAHAMU_INQUIRY_TYPE,
]);
const REFERENCE_PATTERN = /^INQ-\d{8}-[0-9A-F]{32}$/;

type InquiryImageInput = {
  file: File;
  mimeType: string;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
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

function rowsFrom(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (row): row is Record<string, unknown> =>
          Boolean(row) && typeof row === "object" && !Array.isArray(row),
      )
    : [];
}

function recordFrom(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return recordFrom(value[0]);
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function logDatabaseFailure(action: string, response: Response, payload: unknown) {
  const record = recordFrom(payload);
  console.error("[inquiries] Supabase request failed", {
    action,
    status: response.status,
    code: typeof record?.code === "string" ? record.code : undefined,
  });
}

function validateOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const allowed = new Set([request.nextUrl.origin]);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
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
      const appHostname = new URL(appOrigin).hostname;
      if (
        process.env.NODE_ENV !== "production" ||
        !/^(localhost|127\.0\.0\.1)$/.test(appHostname)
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

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validPhone(value: string): boolean {
  const digits = value.match(/\d/g)?.length ?? 0;
  return (
    value.length <= 32 &&
    digits >= 7 &&
    digits <= 15 &&
    /^[+0-9\s().-]+$/.test(value)
  );
}

function validateInquiryFields(fields: {
  name: string;
  email: string;
  phone: string;
  model: string;
  message: string;
  reference: string;
}): string | null {
  if (!REFERENCE_PATTERN.test(fields.reference)) return "Invalid request reference.";
  if (fields.name.length < 2 || fields.name.length > 120) {
    return "Enter your name (2 to 120 characters).";
  }
  if (!validEmail(fields.email)) return "Enter a valid email address.";
  if (!validPhone(fields.phone)) return "Enter a valid phone number.";
  if (fields.model.length > 120) return "Machine or product model must be 120 characters or fewer.";
  if (fields.message.length < 10 || fields.message.length > 5000) {
    return "Describe the issue in 10 to 5,000 characters.";
  }
  return null;
}

function validateMahamuInquiryFields(fields: {
  name: string;
  email: string;
  phone: string;
  model: string;
  message: string;
  reference: string;
}): string | null {
  if (!REFERENCE_PATTERN.test(fields.reference)) return "Invalid request reference.";
  if (fields.model) return "Workshop inquiries do not accept a model.";
  if (fields.name.length < 2 || fields.name.length > 100) {
    return "Enter your name (2 to 100 characters).";
  }
  if (!validEmail(fields.email)) return "Enter a valid email address.";
  if (fields.phone.length > 25 || !validPhone(fields.phone)) {
    return "Enter a valid phone number.";
  }
  if (!fields.message || fields.message.length > 2000) {
    return "Workshop requirements must be between 1 and 2,000 characters.";
  }
  return null;
}

async function getInquiryCaller() {
  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error: userError }, { data: sessionData, error: sessionError }] =
    await Promise.all([supabase.auth.getUser(), supabase.auth.getSession()]);
  if (
    userError ||
    sessionError ||
    !userData.user ||
    !sessionData.session?.access_token
  ) {
    return { status: 401 as const };
  }

  if (userData.user.app_metadata?.account_kind === "staff") {
    return {
      status: 200 as const,
      role: "staff" as const,
      accessToken: sessionData.session.access_token,
    };
  }

  const customer = await customerSessionFromAuth(userData.user, {
    access_token: sessionData.session.access_token,
  });
  if (!customer) return { status: 403 as const };

  return {
    status: 200 as const,
    role: "customer" as const,
    accessToken: customer.accessToken,
  };
}

async function fetchInquiryByReference(
  reference: string,
  customerId: string,
  accessToken: string,
): Promise<Record<string, unknown> | null | "error"> {
  const query = new URLSearchParams({
    select: "inquiry_id,inquiry_images(storage_path)",
    reference: `eq.${reference}`,
    website_customer_id: `eq.${customerId}`,
    limit: "1",
  });
  try {
    const response = await supabaseFetch(`/inquiries?${query}`, {}, accessToken);
    const payload = await readJson(response);
    if (!response.ok) {
      logDatabaseFailure("lookup inquiry reference", response, payload);
      return "error";
    }
    return recordFrom(payload);
  } catch {
    console.error("[inquiries] Inquiry reference lookup failed.");
    return "error";
  }
}

async function uploadInquiryFiles(
  files: InquiryImageInput[],
  inquiryId: string | number,
  reference: string,
  authUserId: string,
  accessToken: string,
  existingPaths: Set<string>,
): Promise<void> {
  const newlyUploadedPaths: string[] = [];
  const newlyInsertedPaths: string[] = [];

  try {
    for (const { file, mimeType } of files) {
      const buffer = await file.arrayBuffer();
      const hash = createHash("sha256").update(Buffer.from(buffer)).digest("hex");
      const storagePath = getInquiryStoragePath(authUserId, reference, hash, mimeType);
      if (existingPaths.has(storagePath)) continue;

      newlyUploadedPaths.push(storagePath);
      await uploadInquiryImage(buffer, storagePath, mimeType, accessToken);

      const metadataResponse = await supabaseFetch(
        "/inquiry_images",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            inquiry_id: inquiryId,
            storage_path: storagePath,
            mime_type: mimeType,
            size_bytes: file.size,
          }),
        },
        accessToken,
      );
      if (!metadataResponse.ok) {
        const payload = await readJson(metadataResponse);
        logDatabaseFailure("insert inquiry image metadata", metadataResponse, payload);
        throw new Error("Unable to save inquiry image metadata.");
      }

      newlyInsertedPaths.push(storagePath);
      existingPaths.add(storagePath);
    }
    return;
  } catch (error) {
    for (const storagePath of newlyInsertedPaths) {
      const query = new URLSearchParams({
        inquiry_id: `eq.${inquiryId}`,
        storage_path: `eq.${storagePath}`,
      });
      try {
        const cleanup = await supabaseFetch(
          `/inquiry_images?${query}`,
          { method: "DELETE", headers: { Prefer: "return=minimal" } },
          accessToken,
        );
        if (!cleanup.ok) {
          logDatabaseFailure("rollback inquiry image metadata", cleanup, null);
        }
      } catch {
        console.error("[inquiries] Inquiry image metadata rollback failed.");
      }
    }
    for (const storagePath of newlyUploadedPaths) {
      try {
        await deleteInquiryImage(storagePath, accessToken);
      } catch {
        console.error("[inquiries] Inquiry image storage cleanup failed.");
      }
    }
    if (error instanceof Error) throw error;
    throw new Error("Unable to upload inquiry images.");
  }
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonError("Service inquiries are temporarily unavailable.", 503);
  }

  try {
    const caller = await getInquiryCaller();
    if (caller.status === 401) return jsonError("Sign in to view inquiries.", 401);
    if (caller.status === 403) return jsonError("A customer or staff account is required.", 403);

    const response = await supabaseFetch(
      "/inquiries?select=*,inquiry_images(*)&order=created_at.desc&limit=100",
      {},
      caller.accessToken,
    );
    const data = await readJson(response);
    if (!response.ok) {
      logDatabaseFailure("list inquiries", response, data);
      return jsonError("Unable to load inquiries right now.", 502);
    }
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[inquiries] Inquiry list request failed", {
      error: error instanceof Error ? error.message : "Unknown server error",
    });
    return jsonError("Unable to load inquiries right now.", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("Service inquiries are temporarily unavailable.", 503);
  }
  if (!validateOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  let sessionResult: Awaited<ReturnType<typeof getCustomerSessionResult>>;
  try {
    sessionResult = await getCustomerSessionResult();
  } catch (error) {
    console.error("[inquiries] Customer authentication lookup failed", {
      error: error instanceof Error ? error.message : "Unknown authentication error",
    });
    return jsonError("Unable to verify your sign-in. Please try again.", 500);
  }
  if (!sessionResult.authenticated) {
    return jsonError("Please sign in with a customer account to submit an inquiry.", 401);
  }
  const customer = sessionResult.customer;
  if (!customer) {
    return jsonError("A verified customer account is required to submit an inquiry.", 403);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_SIZE) {
    return jsonError("The selected files exceed the total upload limit.", 413);
  }

  let formData: FormData;
  if (request.headers.get("content-type")?.includes("application/json")) {
    let payload: unknown;
    try {
      const body = await request.text();
      if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_SIZE) {
        return jsonError("The inquiry request is too large.", 413);
      }
      payload = JSON.parse(body) as unknown;
    } catch {
      return jsonError("The inquiry form could not be read. Please try again.", 400);
    }

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return jsonError("The inquiry form could not be read. Please try again.", 400);
    }
    const body = payload as Record<string, unknown>;
    if (
      body.inquiryType !== MAHAMU_INQUIRY_TYPE ||
      !["reference", "name", "email", "phone", "model", "message"].every(
        (key) => typeof body[key] === "string",
      )
    ) {
      return jsonError("Enter valid workshop inquiry details.", 400);
    }

    formData = new FormData();
    for (const key of [
      "inquiryType",
      "reference",
      "name",
      "email",
      "phone",
      "model",
      "message",
    ]) {
      formData.set(key, String(body[key] ?? ""));
    }
  } else {
    try {
      formData = await request.formData();
    } catch {
      return jsonError("The inquiry form could not be read. Please try again.", 400);
    }
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const inquiryType = formData.get("inquiryType");
  if (
    typeof inquiryType !== "string" ||
    !ALLOWED_INQUIRY_TYPES.has(inquiryType)
  ) {
    return jsonError("Select a valid inquiry type.", 400);
  }
  const model = String(formData.get("model") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const reference = String(formData.get("reference") ?? "").trim().toUpperCase();
  const fieldError =
    inquiryType === MAHAMU_INQUIRY_TYPE
      ? validateMahamuInquiryFields({
          name,
          email,
          phone,
          model,
          message,
          reference,
        })
      : validateInquiryFields({ name, email, phone, model, message, reference });
  if (fieldError) return jsonError(fieldError, 400);

  const fileEntries = formData.getAll("images");
  if (fileEntries.length > MAX_IMAGES) {
    return jsonError(`Attach no more than ${MAX_IMAGES} images.`, 400);
  }
  const files: InquiryImageInput[] = [];
  for (const entry of fileEntries) {
    if (!(entry instanceof File)) return jsonError("One of the selected files is invalid.", 400);
    if (!ALLOWED_IMAGE_TYPES.has(entry.type)) {
      return jsonError("Use JPEG, PNG, or WebP images.", 400);
    }
    if (entry.size < 1 || entry.size > MAX_IMAGE_SIZE) {
      return jsonError("Each image must be between 1 byte and 5 MB.", 400);
    }
    files.push({ file: entry, mimeType: entry.type });
  }

  const existing = await fetchInquiryByReference(
    reference,
    customer.customerId,
    customer.accessToken,
  );
  if (existing === "error") {
    return jsonError("Unable to start your inquiry. Please try again.", 502);
  }

  let inquiryId: string | number;
  let wasCreated = false;
  let existingImagePaths = new Set<string>();
  if (existing) {
    const rawId = existing.inquiry_id;
    if (typeof rawId !== "string" && typeof rawId !== "number") {
      return jsonError("The inquiry could not be loaded. Please try again.", 502);
    }
    inquiryId = rawId;
    const nestedImages = rowsFrom(existing.inquiry_images);
    existingImagePaths = new Set(
      nestedImages
        .map((image) => image.storage_path)
        .filter((path): path is string => typeof path === "string"),
    );
  } else {
    let insertResponse: Response;
    try {
      insertResponse = await supabaseFetch(
        "/inquiries",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            reference,
            inquiry_type: inquiryType,
            website_customer_id: customer.customerId,
            customer_name: name,
            customer_email: email,
            customer_phone: phone,
            model,
            message,
          }),
        },
        customer.accessToken,
      );
    } catch {
      console.error("[inquiries] Inquiry creation request could not reach Supabase.");
      return jsonError("Unable to submit your inquiry right now. Please try again.", 502);
    }
    const payload = await readJson(insertResponse);
    if (!insertResponse.ok) {
      logDatabaseFailure("create inquiry", insertResponse, payload);
      return jsonError("Unable to submit your inquiry right now. Please try again.", 502);
    }
    const record = recordFrom(payload);
    const rawId = record?.inquiry_id;
    if (typeof rawId !== "string" && typeof rawId !== "number") {
      console.error("[inquiries] Inquiry insert returned no inquiry_id.");
      return jsonError("Unable to confirm your inquiry. Please retry submission.", 502);
    }
    inquiryId = rawId;
    wasCreated = true;
  }

  try {
    await uploadInquiryFiles(
      files,
      inquiryId,
      reference,
      customer.id,
      customer.accessToken,
      existingImagePaths,
    );
  } catch {
    console.error("[inquiries] Inquiry attachment submission failed", {
      reference,
      inquiryCreated: wasCreated || Boolean(existing),
    });
    return jsonError(
      "Your inquiry was started, but we could not save every image. Your details are preserved; please retry to finish attaching the images.",
      502,
    );
  }

  const finalQuery = new URLSearchParams({
    select: "*,inquiry_images(*)",
    inquiry_id: `eq.${inquiryId}`,
    limit: "1",
  });
  let finalResponse: Response;
  try {
    finalResponse = await supabaseFetch(
      `/inquiries?${finalQuery}`,
      {},
      customer.accessToken,
    );
  } catch {
    console.error("[inquiries] Inquiry confirmation request could not reach Supabase.");
    return jsonError("Your inquiry could not be confirmed. Please retry submission.", 502);
  }
  const finalData = await readJson(finalResponse);
  if (!finalResponse.ok) {
    logDatabaseFailure("confirm inquiry submission", finalResponse, finalData);
    return jsonError("Your inquiry could not be confirmed. Please retry submission.", 502);
  }

  return NextResponse.json(
    { success: true, data: rowsFrom(finalData)[0] ?? { inquiry_id: inquiryId, reference } },
    { status: wasCreated ? 201 : 200 },
  );
}
