import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { isSupabaseConfiguredMock, supabaseFetchMock } = vi.hoisted(() => ({
  isSupabaseConfiguredMock: vi.fn(),
  supabaseFetchMock: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  isSupabaseConfigured: isSupabaseConfiguredMock,
  supabaseFetch: supabaseFetchMock,
}));

import { POST } from "./route";

function trackingRequest(
  body: unknown,
  clientIp = "192.0.2.1",
): NextRequest {
  return new NextRequest("http://localhost/api/orders/track", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": clientIp,
    },
    body: JSON.stringify(body),
  });
}

describe("public order tracking API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfiguredMock.mockReturnValue(true);
  });

  it("passes both trimmed lookup values to the RPC and returns only safe tracking fields", async () => {
    supabaseFetchMock.mockResolvedValue(
      Response.json([
        {
          reference: "SAS-000123",
          status: "processing",
          tracking_number: "TRK-0001",
          created_at: "2026-12-17T10:00:00Z",
          phone: "0771234567",
          email: "private@example.test",
        },
      ]),
    );

    const response = await POST(
      trackingRequest({
        reference: "  SAS-000123 ",
        phone: " 0771234567 ",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: {
        reference: "SAS-000123",
        status: "processing",
        tracking_number: "TRK-0001",
        created_at: "2026-12-17T10:00:00Z",
      },
    });
    expect(supabaseFetchMock).toHaveBeenCalledWith(
      "/rpc/public_track_order",
      {
        method: "POST",
        body: JSON.stringify({
          p_reference: "SAS-000123",
          p_phone: "0771234567",
        }),
      },
    );
  });

  it("returns the same generic 404 for an empty RPC result", async () => {
    supabaseFetchMock.mockResolvedValue(Response.json([]));

    const response = await POST(
      trackingRequest({ reference: "SAS-000123", phone: "0771234567" }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      success: false,
      message: "Order not found.",
    });
  });

  it("rejects incomplete lookup details without calling Supabase", async () => {
    const response = await POST(trackingRequest({ reference: "SAS-000123" }));

    expect(response.status).toBe(400);
    expect(supabaseFetchMock).not.toHaveBeenCalled();
  });

  it("hides upstream error details from the public response", async () => {
    supabaseFetchMock.mockResolvedValue(
      new Response("sensitive upstream detail", { status: 500 }),
    );

    const response = await POST(
      trackingRequest(
        { reference: "SAS-000123", phone: "0771234567" },
        "192.0.2.2",
      ),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      message: "Order tracking is temporarily unavailable.",
    });
  });

  it("limits repeated lookups from the same client", async () => {
    supabaseFetchMock.mockResolvedValue(Response.json([]));
    const requestBody = {
      reference: "SAS-000123",
      phone: "0771234567",
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await POST(trackingRequest(requestBody, "192.0.2.3"));
    }

    const limitedResponse = await POST(
      trackingRequest(requestBody, "192.0.2.3"),
    );

    expect(limitedResponse.status).toBe(429);
    expect(supabaseFetchMock).toHaveBeenCalledTimes(10);
  });
});
