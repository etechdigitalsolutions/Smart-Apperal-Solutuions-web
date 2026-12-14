import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getCustomerSessionResult,
  isSupabaseConfigured,
  supabaseFetch,
} from "@/lib/supabase-server";

const MAX_BODY_SIZE = 16 * 1024;
const MAX_ITEMS = 8;

type QuotationItemInput = {
  itemId: number;
  quantity: number;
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

function parseItems(value: unknown): QuotationItemInput[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ITEMS) {
    return null;
  }

  const seenItemIds = new Set<number>();
  const items: QuotationItemInput[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const item = entry as Record<string, unknown>;
    const itemId = Number(item.itemId ?? item.item_id);
    const quantity = Number(item.quantity);
    if (
      !Number.isSafeInteger(itemId) ||
      itemId < 1 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 999 ||
      seenItemIds.has(itemId)
    ) {
      return null;
    }
    seenItemIds.add(itemId);
    items.push({ itemId, quantity });
  }
  return items;
}

function logDatabaseFailure(action: string, response: Response, payload: unknown) {
  const record = recordFrom(payload);
  console.error("[quotations] Supabase request failed", {
    action,
    status: response.status,
    code: typeof record?.code === "string" ? record.code : undefined,
  });
}

function createQuotationReference(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
  return `QT-${date}-${suffix}`;
}

async function removeIncompleteQuotation(
  quotationId: string | number,
  customerId: string,
  accessToken: string,
): Promise<void> {
  const params = new URLSearchParams({
    quotation_id: `eq.${quotationId}`,
    website_customer_id: `eq.${customerId}`,
  });
  try {
    const response = await supabaseFetch(
      `/quotations?${params}`,
      { method: "DELETE" },
      accessToken,
    );
    if (!response.ok) {
      console.error("[quotations] Could not remove an incomplete quotation", {
        status: response.status,
      });
    }
  } catch {
    console.error("[quotations] Could not reach Supabase to remove an incomplete quotation.");
  }
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonError("We could not load your quotations right now.", 503);
  }

  try {
    const session = await getCustomerSessionResult();
    if (!session.authenticated) {
      return jsonError("Please sign in to view your quotations.", 401);
    }
    if (!session.customer) {
      return jsonError("A customer account is required to view quotations.", 403);
    }

    const params = new URLSearchParams({
      select: "*,quotation_items(*)",
      website_customer_id: `eq.${session.customer.customerId}`,
      order: "created_at.desc",
      limit: "100",
    });
    const response = await supabaseFetch(
      `/quotations?${params}`,
      {},
      session.customer.accessToken,
    );
    const data = await readJson(response);
    if (!response.ok) {
      logDatabaseFailure("list quotations", response, data);
      return jsonError("We could not load your quotations right now.", 502);
    }
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[quotations] Quotation list request failed", {
      error: error instanceof Error ? error.message : "Unknown server error",
    });
    return jsonError("We could not load your quotations right now.", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 503);
  }
  if (!validateOrigin(request)) {
    return jsonError("This request could not be verified.", 403);
  }

  let session: Awaited<ReturnType<typeof getCustomerSessionResult>>;
  try {
    session = await getCustomerSessionResult();
  } catch (error) {
    console.error("[quotations] Customer authentication lookup failed", {
      error: error instanceof Error ? error.message : "Unknown authentication error",
    });
    return jsonError("Please sign in to submit a quotation request.", 401);
  }
  if (!session.authenticated) {
    return jsonError("Please sign in to submit a quotation request.", 401);
  }
  const customer = session.customer;
  if (!customer) {
    return jsonError("A customer account is required to submit a quotation request.", 403);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 413);
  }

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_SIZE) {
      return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 413);
    }
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError("Invalid quotation request.", 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError("Invalid quotation request.", 400);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const items = parseItems(body.items);
  if (
    name.length < 2 ||
    name.length > 120 ||
    !validEmail(email) ||
    !validPhone(phone) ||
    notes.length > 2000 ||
    !items
  ) {
    return jsonError("Invalid quotation request.", 400);
  }

  const productParams = new URLSearchParams({
    select: "*",
    item_id: `in.(${items.map((item) => item.itemId).join(",")})`,
  });
  let productsResponse: Response;
  try {
    productsResponse = await supabaseFetch(`/web_catalogue?${productParams}`);
  } catch {
    console.error("[quotations] Catalogue lookup request could not reach Supabase.");
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }
  const productData = await readJson(productsResponse);
  if (!productsResponse.ok) {
    logDatabaseFailure("load selected products", productsResponse, productData);
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }

  const productsById = new Map<number, { name: string; price: number }>();
  for (const product of rowsFrom(productData)) {
    const itemId = Number(product.item_id ?? product.id);
    const itemName = String(product.name ?? product.item_name ?? "").trim();
    const rawPrice =
      product.retail_price ??
      product.live_price ??
      product.price ??
      product.selling_price ??
      0;
    const price = Number(rawPrice);
    if (
      Number.isSafeInteger(itemId) &&
      itemId > 0 &&
      itemName &&
      Number.isFinite(price) &&
      price >= 0
    ) {
      productsById.set(itemId, { name: itemName, price });
    }
  }
  if (items.some((item) => !productsById.has(item.itemId))) {
    return jsonError("One or more selected products are no longer available.", 400);
  }

  const reference = createQuotationReference();
  let quotationResponse: Response;
  try {
    quotationResponse = await supabaseFetch(
      "/quotations",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          reference,
          website_customer_id: customer.customerId,
          customer_name: name,
          customer_email: email,
          customer_phone: phone,
          notes,
        }),
      },
      customer.accessToken,
    );
  } catch {
    console.error("[quotations] Quotation creation request could not reach Supabase.");
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }
  const quotationData = await readJson(quotationResponse);
  if (!quotationResponse.ok) {
    logDatabaseFailure("create quotation", quotationResponse, quotationData);
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }

  const quotation = recordFrom(quotationData);
  const quotationId = quotation?.quotation_id;
  if (typeof quotationId !== "string" && typeof quotationId !== "number") {
    console.error("[quotations] Quotation insert returned no quotation_id.");
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }

  const itemRows: Array<Record<string, string | number>> = [];
  for (const item of items) {
    const product = productsById.get(item.itemId);
    if (!product) {
      await removeIncompleteQuotation(
        quotationId,
        customer.customerId,
        customer.accessToken,
      );
      return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
    }
    itemRows.push({
      quotation_id: quotationId,
      item_id: item.itemId,
      item_name: product.name,
      quantity: item.quantity,
      snapshot_unit_price: product.price,
    });
  }

  let itemsResponse: Response;
  try {
    itemsResponse = await supabaseFetch(
      "/quotation_items",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(itemRows),
      },
      customer.accessToken,
    );
  } catch {
    console.error("[quotations] Quotation item request could not reach Supabase.");
    await removeIncompleteQuotation(
      quotationId,
      customer.customerId,
      customer.accessToken,
    );
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }
  const itemsData = await readJson(itemsResponse);
  if (!itemsResponse.ok) {
    logDatabaseFailure("create quotation items", itemsResponse, itemsData);
    await removeIncompleteQuotation(
      quotationId,
      customer.customerId,
      customer.accessToken,
    );
    return jsonError("We could not send your request right now. Please call us on 071 206 1850.", 502);
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        quotation_id: quotationId,
        reference:
          typeof quotation?.reference === "string"
            ? quotation.reference
            : reference,
        customer_name: name,
        customer_email: email,
        customer_phone: phone,
        notes,
        quotation_items: itemRows,
      },
    },
    { status: 201 },
  );
}
