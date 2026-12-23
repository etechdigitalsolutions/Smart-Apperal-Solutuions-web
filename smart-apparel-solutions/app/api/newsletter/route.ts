import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

const MAX_BODY_SIZE = 2 * 1024;
const DUPLICATE_EMAIL_MESSAGE = "This email address is already subscribed.";
const UNAVAILABLE_MESSAGE = "Newsletter sign-up is temporarily unavailable.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isDuplicateSubscription(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(isDuplicateSubscription);
  if (typeof value === "string") {
    return /already(?:\s+been)?\s+subscribed|duplicate|already\s+exists/i.test(
      value,
    );
  }
  if (!isRecord(value)) return false;

  const code = value.code ?? value.error_code;
  const message = value.message ?? value.details ?? value.error;
  return (
    code === "23505" ||
    value.already_subscribed === true ||
    value.alreadySubscribed === true ||
    (typeof value.status === "string" &&
      /already[_\s-]*subscribed|duplicate/i.test(value.status)) ||
    (typeof message === "string" &&
      /already(?:\s+been)?\s+subscribed|duplicate|already\s+exists/i.test(
        message,
      ))
  );
}

async function readResponseBody(
  response: Response,
): Promise<{ data: unknown; validJson: boolean }> {
  const text = await response.text();
  if (!text) return { data: null, validJson: true };
  try {
    return { data: JSON.parse(text) as unknown, validJson: true };
  } catch {
    return { data: null, validJson: false };
  }
}

function duplicateResponse() {
  return NextResponse.json({
    success: true,
    alreadySubscribed: true,
    message: DUPLICATE_EMAIL_MESSAGE,
  });
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 413 },
    );
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_SIZE) {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 413 },
    );
  }

  let email: string;
  try {
    const body: unknown = JSON.parse(rawBody);
    if (!isRecord(body) || typeof body.email !== "string") {
      throw new Error("Invalid newsletter request.");
    }
    email = body.email.trim();
  } catch {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 400 },
    );
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 400 },
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: UNAVAILABLE_MESSAGE },
      { status: 503 },
    );
  }

  try {
    const upstream = await supabaseFetch("/rpc/public_subscribe_newsletter", {
      method: "POST",
      body: JSON.stringify({ p_email: email }),
    });
    const { data, validJson } = await readResponseBody(upstream);

    if (isDuplicateSubscription(data)) return duplicateResponse();

    if (
      !upstream.ok ||
      !validJson ||
      !isRecord(data) ||
      data.subscribed !== true
    ) {
      const code = isRecord(data)
        ? data.code ?? data.error_code
        : undefined;
      console.error("[newsletter] Supabase request failed", {
        status: upstream.status,
        code: typeof code === "string" ? code : undefined,
      });
      return NextResponse.json(
        { success: false, message: UNAVAILABLE_MESSAGE },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      alreadySubscribed: false,
    });
  } catch (error) {
    console.error("[newsletter] Supabase request failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: UNAVAILABLE_MESSAGE },
      { status: 502 },
    );
  }
}
