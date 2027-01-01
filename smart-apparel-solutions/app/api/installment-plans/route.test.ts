import { beforeEach, describe, expect, it, vi } from "vitest";

const { isSupabaseConfigured, supabaseFetch } = vi.hoisted(() => ({
  isSupabaseConfigured: vi.fn(),
  supabaseFetch: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  isSupabaseConfigured,
  supabaseFetch,
}));

import { GET } from "./route";

describe("public installment plans API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfigured.mockReturnValue(true);
  });

  it("requests only the public, server-computed plan data from the RPC", async () => {
    const plan = {
      item_id: "ITEM001",
      item_code: "ITEM001",
      name: "Test Item",
      category_name: null,
      image_url: null,
      available_qty: 2,
      retail_price: 3000,
      max_months: 12,
      min_down_payment_percent: 0,
      display_order: 0,
      purchase_price: 2000,
      tiers: [
        {
          months: 3,
          discount_percent: 50,
          discount_amount: 500,
          net_total: 2500,
          down_payment: 0,
          financed_amount: 2500,
          monthly_amount: 833.33,
          purchase_price: 2000,
        },
      ],
    };
    supabaseFetch.mockResolvedValueOnce(Response.json([plan]));

    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      success: true,
      data: [
        {
          item_id: "ITEM001",
          retail_price: 3000,
          tiers: [{ months: 3, net_total: 2500 }],
        },
      ],
    });
    expect(JSON.stringify(body)).not.toContain("purchase_price");
    expect(supabaseFetch).toHaveBeenCalledWith(
      "/rpc/get_public_installment_plans",
      { method: "POST", body: "{}" },
    );
  });

  it("returns an explicit configuration error without calling Supabase", async () => {
    isSupabaseConfigured.mockReturnValue(false);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      success: false,
      message: "Supabase is not configured.",
    });
    expect(supabaseFetch).not.toHaveBeenCalled();
  });

  it("propagates upstream errors and rejects malformed responses", async () => {
    supabaseFetch.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const upstreamError = await GET();
    expect(upstreamError.status).toBe(500);

    supabaseFetch.mockResolvedValueOnce(Response.json({ unexpected: true }));
    const malformedResponse = await GET();
    expect(malformedResponse.status).toBe(502);
    expect(await malformedResponse.json()).toMatchObject({
      success: false,
      message: "Invalid installment plans response.",
    });

    supabaseFetch.mockResolvedValueOnce(Response.json([{ item_id: "ITEM001" }]));
    const malformedPlan = await GET();
    expect(malformedPlan.status).toBe(502);
  });
});
