import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

const MAX_BODY_SIZE = 2 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_MAX_CLIENTS = 5000;
const rateLimitByClient = new Map<
  string,
  { windowStartedAt: number; requestCount: number }
>();

interface TrackedOrder {
  reference: string;
  status: string;
  tracking_number: string | null;
  created_at: string;
}

function isRateLimited(request: NextRequest): boolean {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIp =
    request.headers.get("x-real-ip") ||
    forwardedFor?.split(",").map((value) => value.trim()).filter(Boolean)[0] ||
    "unknown";
  const now = Date.now();

  for (const [ip, entry] of rateLimitByClient) {
    if (now - entry.windowStartedAt >= RATE_LIMIT_WINDOW_MS) {
      rateLimitByClient.delete(ip);
    }
  }

  const entry = rateLimitByClient.get(clientIp);
  if (entry && now - entry.windowStartedAt < RATE_LIMIT_WINDOW_MS) {
    entry.requestCount += 1;
    return entry.requestCount > RATE_LIMIT_MAX_REQUESTS;
  }

  if (rateLimitByClient.size >= RATE_LIMIT_MAX_CLIENTS) {
    const oldestClient = rateLimitByClient.keys().next().value;
    if (oldestClient !== undefined) rateLimitByClient.delete(oldestClient);
  }
  rateLimitByClient.set(clientIp, {
    windowStartedAt: now,
    requestCount: 1,
  });
  return false;
}

function getTrackedOrder(value: unknown): TrackedOrder | null | "invalid" {
  const row = Array.isArray(value) ? value[0] : value;
  if (row === null || row === undefined) return null;
  if (!row || typeof row !== "object" || Array.isArray(row)) return "invalid";

  const record = row as Record<string, unknown>;
  const reference = record.reference ?? record.order_reference;
  const { status, tracking_number: trackingNumber, created_at: createdAt } =
    record;

  if (
    typeof reference !== "string" ||
    !reference.trim() ||
    typeof status !== "string" ||
    !status.trim() ||
    (trackingNumber !== null && typeof trackingNumber !== "string") ||
    typeof createdAt !== "string" ||
    !Number.isFinite(Date.parse(createdAt))
  ) {
    return "invalid";
  }

  return {
    reference: reference.trim(),
    status: status.trim(),
    tracking_number: trackingNumber,
    created_at: createdAt,
  };
}

export async function POST(request: NextRequest) {
  if (isRateLimited(request)) {
    return NextResponse.json(
      { success: false, message: "Order tracking is temporarily unavailable." },
      { status: 429 },
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return NextResponse.json(
      { success: false, message: "Invalid tracking request." },
      { status: 413 },
    );
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_SIZE) {
    return NextResponse.json(
      { success: false, message: "Invalid tracking request." },
      { status: 413 },
    );
  }

  let reference: string;
  let phone: string;
  try {
    const body: unknown = JSON.parse(rawBody);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("Invalid tracking request.");
    }
    const input = body as Record<string, unknown>;
    if (
      typeof input.reference !== "string" ||
      typeof input.phone !== "string"
    ) {
      throw new Error("Invalid tracking request.");
    }
    reference = input.reference.trim();
    phone = input.phone.trim();
    if (
      !reference ||
      !phone ||
      reference.length > 100 ||
      phone.length > 40
    ) {
      throw new Error("Invalid tracking request.");
    }
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid tracking request." },
      { status: 400 },
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: "Order tracking is temporarily unavailable." },
      { status: 503 },
    );
  }

  try {
    const upstream = await supabaseFetch("/rpc/public_track_order", {
      method: "POST",
      body: JSON.stringify({
        p_reference: reference,
        p_phone: phone,
      }),
    });

    if (!upstream.ok) {
      console.error("[orders/track] Supabase tracking RPC failed", {
        status: upstream.status,
      });
      return NextResponse.json(
        {
          success: false,
          message: "Order tracking is temporarily unavailable.",
        },
        { status: 502 },
      );
    }

    const result: unknown = await upstream.json();
    if (
      Array.isArray(result) &&
      result.length > 1
    ) {
      console.error("[orders/track] Supabase tracking RPC returned multiple rows");
      return NextResponse.json(
        {
          success: false,
          message: "Order tracking is temporarily unavailable.",
        },
        { status: 502 },
      );
    }

    const order = getTrackedOrder(result);
    if (order === null) {
      return NextResponse.json(
        { success: false, message: "Order not found." },
        { status: 404 },
      );
    }
    if (order === "invalid") {
      console.error("[orders/track] Supabase tracking RPC returned an invalid result");
      return NextResponse.json(
        {
          success: false,
          message: "Order tracking is temporarily unavailable.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    console.error("[orders/track] Supabase tracking request failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Order tracking is temporarily unavailable." },
      { status: 502 },
    );
  }
}
