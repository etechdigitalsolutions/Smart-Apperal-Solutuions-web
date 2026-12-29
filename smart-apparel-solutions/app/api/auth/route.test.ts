import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  createServerClient: vi.fn(),
  customerAuthPayload: vi.fn(),
  customerSessionFromAuth: vi.fn(),
  getCustomerSession: vi.fn(),
  isSupabaseAdminConfigured: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  maybeSingle: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAdminClient: mocks.createAdminClient,
  isSupabaseAdminConfigured: mocks.isSupabaseAdminConfigured,
}));

vi.mock("@/lib/supabase-server", () => ({
  createSupabaseServerClient: mocks.createServerClient,
  customerAuthPayload: mocks.customerAuthPayload,
  customerSessionFromAuth: mocks.customerSessionFromAuth,
  getCustomerSession: mocks.getCustomerSession,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));

import { POST } from "./route";

function loginRequest(email = "customer@example.test") {
  return new NextRequest("http://localhost/api/auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "login",
      email,
      password: "provided-password",
    }),
  });
}

describe("customer login account status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.isSupabaseAdminConfigured.mockReturnValue(true);
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials" },
    });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({
      data: { account_status: "soft_deleted" },
      error: null,
    });
    mocks.createAdminClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: mocks.maybeSingle }),
        }),
      }),
    });
    mocks.createServerClient.mockResolvedValue({
      auth: {
        signInWithPassword: mocks.signInWithPassword,
        signOut: mocks.signOut,
      },
    });
  });

  it("returns a deleted-account message when the deleted account password is rejected", async () => {
    const response = await POST(loginRequest());

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      success: false,
      message: "This account has been deleted.",
    });
  });

  it("keeps the generic credentials message for an account that is not soft-deleted", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { account_status: "active" },
      error: null,
    });

    const response = await POST(loginRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      message: "Unable to sign in with those credentials.",
    });
  });

  it("surfaces account-status lookup failures instead of masking them as invalid credentials", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: "DB_UNAVAILABLE" },
    });

    const response = await POST(loginRequest());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      success: false,
      message: "Unable to verify account status. Please try again.",
    });
  });
});
