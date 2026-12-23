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

function newsletterRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/newsletter", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("public newsletter API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfiguredMock.mockReturnValue(true);
  });

  it("calls the public RPC with the documented parameter and returns success", async () => {
    supabaseFetchMock.mockResolvedValue(Response.json({ subscribed: true }));

    const response = await POST(
      newsletterRequest({ email: " subscriber@example.com " }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      alreadySubscribed: false,
    });
    expect(supabaseFetchMock).toHaveBeenCalledWith(
      "/rpc/public_subscribe_newsletter",
      {
        method: "POST",
        body: JSON.stringify({ p_email: "subscriber@example.com" }),
      },
    );
  });

  it("rejects invalid email addresses without calling Supabase", async () => {
    const response = await POST(newsletterRequest({ email: "not-an-email" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      message: "Enter a valid email address.",
    });
    expect(supabaseFetchMock).not.toHaveBeenCalled();
  });

  it("treats a duplicate constraint response as an idempotent success", async () => {
    supabaseFetchMock.mockResolvedValue(
      Response.json(
        { code: "23505", message: "duplicate key value" },
        { status: 409 },
      ),
    );

    const response = await POST(
      newsletterRequest({ email: "subscriber@example.com" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      alreadySubscribed: true,
      message: "This email address is already subscribed.",
    });
  });

  it("returns a safe error when Supabase fails", async () => {
    supabaseFetchMock.mockResolvedValue(
      Response.json(
        { code: "42501", message: "private database detail" },
        { status: 500 },
      ),
    );

    const response = await POST(
      newsletterRequest({ email: "subscriber@example.com" }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      message: "Newsletter sign-up is temporarily unavailable.",
    });
  });

  it("does not report success for an unexpected RPC result", async () => {
    supabaseFetchMock.mockResolvedValue(Response.json({ subscribed: false }));

    const response = await POST(
      newsletterRequest({ email: "subscriber@example.com" }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      message: "Newsletter sign-up is temporarily unavailable.",
    });
  });

  it("reports missing Supabase configuration without making a request", async () => {
    isSupabaseConfiguredMock.mockReturnValue(false);

    const response = await POST(
      newsletterRequest({ email: "subscriber@example.com" }),
    );

    expect(response.status).toBe(503);
    expect(supabaseFetchMock).not.toHaveBeenCalled();
  });
});
