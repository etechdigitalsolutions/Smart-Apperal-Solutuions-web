import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";
import { mapProduct } from "@/lib/catalog-product";
import { getFeaturedProductPriceFields, type FeaturedPricingRow } from "@/lib/featured-product-pricing";
import type { Product } from "@/types";

type Campaign = {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
};

type ItemRow = { campaign_id: string; item_id: string; display_order: number } & FeaturedPricingRow;

class FeaturedProductsSchemaUnavailable extends Error {
  constructor() {
    super("Featured products database tables are unavailable.");
  }
}
class FeaturedProductsPolicyUnavailable extends Error {
  constructor(readonly diagnostic: string) {
    super("Featured products database permissions are unavailable.");
  }
}

function err(message: string, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

async function ensureSupabaseSuccess(
  response: Response,
  message: string,
  includeDiagnostic = false,
) {
  if (response.ok) return;
  let code = "";
  let databaseMessage = "";
  try {
    const payload = await response.json() as { code?: string; message?: string };
    code = payload.code || "";
    databaseMessage = payload.message || "";
  } catch {
    // Keep the API error generic when Supabase returns a non-JSON response.
  }
  if (code === "PGRST205" || code === "42P01") {
    throw new FeaturedProductsSchemaUnavailable();
  }
  if (code === "42501") {
    const detail = includeDiagnostic && process.env.NODE_ENV !== "production"
      ? ` (${code}${databaseMessage ? `: ${databaseMessage}` : ""})`
      : "";
    throw new FeaturedProductsPolicyUnavailable(includeDiagnostic ? `${message}${detail}` : databaseMessage);
  }
  console.error("[featured-products] Supabase request failed", {
    status: response.status,
    code: code || "unknown",
    message: databaseMessage || undefined,
  });
  const detail = includeDiagnostic && process.env.NODE_ENV !== "production"
    ? ` (${code || response.status}${databaseMessage ? `: ${databaseMessage}` : ""})`
    : "";
  throw new Error(`${message}${detail}`);
}

async function getStaffCaller() {
  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  const user = userData.user;
  const token = sessionData.session?.access_token;
  if (error || !user || !token) return null;
  if (user.app_metadata?.account_kind !== "staff") return null;
  return { token };
}

async function getCampaign(accessToken?: string, staff = false) {
  let path = "/featured_product_campaigns?select=*&order=updated_at.desc&limit=1";
  if (!staff) {
    path = "/featured_product_campaigns?select=*&is_published=eq.true&order=updated_at.desc&limit=1";
  }
  const response = await supabaseFetch(path, {}, accessToken);
  await ensureSupabaseSuccess(response, "Unable to load the featured products campaign.");
  const rows = await response.json() as Campaign[];
  return rows[0] ?? null;
}

async function getItems(campaignId: string, accessToken?: string) {
  const response = await supabaseFetch(
    `/featured_product_items?select=campaign_id,item_id,display_order,original_price,promo_price&campaign_id=eq.${campaignId}&order=display_order.asc,item_id.asc`,
    {},
    accessToken,
  );
  await ensureSupabaseSuccess(response, "Unable to load featured product selections.");
  return await response.json() as ItemRow[];
}

async function getProducts(items: ItemRow[]): Promise<Product[]> {
  if (!items.length) return [];
  const ids = items.slice(0, 12).map((item) => item.item_id);
  const response = await supabaseFetch(
    `/web_catalogue?select=*&limit=200&item_id=in.(${ids.map(encodeURIComponent).join(",")})`,
  );
  if (!response.ok) throw new Error("Unable to load featured catalogue products.");
  const rows = await response.json() as Record<string, unknown>[];
  const byId = new Map(rows.map((row) => [String(row.item_id ?? row.id ?? ""), mapProduct(row)]));
  const products: Product[] = [];
  for (const item of items.slice(0, 12)) {
    const product = byId.get(item.item_id);
    if (product) {
      products.push({
        ...product,
        ...getFeaturedProductPriceFields(product.price, item),
      });
    }
  }
  return products;
}

export async function GET() {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  try {
    const staff = await getStaffCaller();
    const campaign = await getCampaign(staff?.token, Boolean(staff));
    if (!campaign) return NextResponse.json({
      success: true,
      data: { campaign: null, products: [], configured: true },
    });
    const items = await getItems(campaign.campaign_id, staff?.token);
    const products = await getProducts(items);
    return NextResponse.json({
      success: true,
      data: { campaign, products, configured: true },
    });
  } catch (error) {
    if (error instanceof FeaturedProductsSchemaUnavailable) {
      return NextResponse.json({
        success: true,
        message: "Apply the featured products database migration to enable campaign management.",
        data: { campaign: null, products: [], configured: false },
      });
    }
    if (error instanceof FeaturedProductsPolicyUnavailable) {
      return NextResponse.json({
        success: true,
        message: process.env.NODE_ENV !== "production" && error.diagnostic
          ? `Featured products access is blocked: ${error.diagnostic}`
          : "Apply the featured products RLS fix migration to enable campaign access.",
        data: { campaign: null, products: [], configured: false },
      });
    }
    return err(error instanceof Error ? error.message : "Unable to load featured products.", 502);
  }
}

export async function PUT(request: NextRequest) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const staff = await getStaffCaller();
  if (!staff) return err("Staff access required.", 403);

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return err("Invalid JSON body.");
  }

  const itemIds = Array.isArray(body.item_ids)
    ? [...new Set(body.item_ids.map((value) => String(value)).filter(Boolean))].slice(0, 12)
    : [];
  const publish = body.publish === true;
  const startAt = typeof body.promo_start_at === "string" && body.promo_start_at ? body.promo_start_at : null;
  const endAt = typeof body.promo_end_at === "string" && body.promo_end_at ? body.promo_end_at : null;
  if (startAt && Number.isNaN(Date.parse(startAt))) return err("Invalid promotion start date.", 422);
  if (endAt && Number.isNaN(Date.parse(endAt))) return err("Invalid promotion end date.", 422);
  if (startAt && endAt && Date.parse(endAt) <= Date.parse(startAt)) {
    return err("Promotion end must be later than its start.", 422);
  }
  if (publish && (!startAt || !endAt)) {
    return err("Start and end dates are required to publish the campaign.", 422);
  }
  if (publish && itemIds.length === 0) {
    return err("Select at least one product before publishing.", 422);
  }

  try {
    const existing = await getCampaign(staff.token, true);
    let campaignId = existing?.campaign_id;
    if (campaignId) {
      const response = await supabaseFetch(
        `/featured_product_campaigns?campaign_id=eq.${campaignId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: "Featured Products",
            subtitle: "Discover exclusive deals and special prices on selected products.",
            promo_start_at: startAt,
            promo_end_at: endAt,
            is_published: publish,
          }),
        },
        staff.token,
      );
      await ensureSupabaseSuccess(response, "Unable to save the featured products campaign.", true);
    } else {
      const response = await supabaseFetch(
        "/featured_product_campaigns",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            title: "Featured Products",
            subtitle: "Discover exclusive deals and special prices on selected products.",
            promo_start_at: startAt,
            promo_end_at: endAt,
            is_published: publish,
          }),
        },
        staff.token,
      );
      await ensureSupabaseSuccess(response, "Unable to create the featured products campaign.", true);
      const rows = await response.json() as Campaign[];
      campaignId = rows[0]?.campaign_id;
    }
    if (!campaignId) throw new Error("Campaign could not be saved.");

    const deleteResponse = await supabaseFetch(
      `/featured_product_items?campaign_id=eq.${campaignId}`,
      { method: "DELETE" },
      staff.token,
    );
    await ensureSupabaseSuccess(deleteResponse, "Unable to replace featured product selections.", true);

    if (itemIds.length) {
      const insertResponse = await supabaseFetch(
        "/featured_product_items",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(itemIds.map((itemId, index) => ({
            campaign_id: campaignId,
            item_id: itemId,
            display_order: index,
          }))),
        },
        staff.token,
      );
      await ensureSupabaseSuccess(insertResponse, "Unable to save featured product selections.", true);
    }

    const campaign = await getCampaign(staff.token, true);
    const items = await getItems(campaignId, staff.token);
    const products = await getProducts(items);
    return NextResponse.json({ success: true, data: { campaign, products } });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Unable to save featured products.", 502);
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) return err("Supabase is not configured.", 503);
  const staff = await getStaffCaller();
  if (!staff) return err("Staff access required.", 403);
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return err("Invalid JSON body.");
  }
  if (typeof body.is_published !== "boolean") return err("is_published must be a boolean.");
  try {
    const campaign = await getCampaign(staff.token, true);
    if (!campaign) return err("No featured products campaign exists.", 404);
    if (body.is_published) {
      if (!campaign.promo_start_at || !campaign.promo_end_at) {
        return err("Start and end dates are required to publish the campaign.", 422);
      }
      const items = await getItems(campaign.campaign_id, staff.token);
      if (!items.length) return err("Select at least one product before publishing.", 422);
    }
    const response = await supabaseFetch(
      `/featured_product_campaigns?campaign_id=eq.${campaign.campaign_id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_published: body.is_published }),
      },
      staff.token,
    );
    await ensureSupabaseSuccess(response, "Unable to update campaign status.", true);
    const updated = await getCampaign(staff.token, true);
    return NextResponse.json({ success: true, data: { campaign: updated } });
  } catch (error) {
    return err(error instanceof Error ? error.message : "Unable to update campaign.", 502);
  }
}
