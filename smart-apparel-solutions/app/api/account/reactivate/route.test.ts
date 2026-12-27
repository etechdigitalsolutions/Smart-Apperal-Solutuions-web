import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  createServerClient: vi.fn(),
  getAccessTokenAccountKind: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  isSupabaseAdminConfigured: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  maybeSingle: vi.fn(),
  refreshSession: vi.fn(),
  rpc: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  createSupabaseServerClient: mocks.createServerClient,
  getAccessTokenAccountKind: mocks.getAccessTokenAccountKind,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAdminClient: mocks.createAdminClient,
  isSupabaseAdminConfigured: mocks.isSupabaseAdminConfigured,
}));

import { POST } from "./route";

function requestWith(body: unknown) {
  return new NextRequest("https://store.example/api/account/reactivate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://store.example",
    },
    body: JSON.stringify(body),
  });
}

describe("account reactivation API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://store.example");
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.isSupabaseAdminConfigured.mockReturnValue(true);
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          email: "customer@example.test",
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      },
      error: null,
    });
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: "recovery-token" } },
      error: null,
    });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.rpc.mockResolvedValue({ data: { success: true }, error: null });
    mocks.refreshSession.mockResolvedValue({
      data: { session: { access_token: "customer-token" } },
      error: null,
    });
    mocks.getAccessTokenAccountKind.mockReturnValue("customer");
    mocks.maybeSingle.mockResolvedValue({
      data: {
        account_status: "soft_deleted",
        deleted_at: "2026-01-01T00:00:00.000Z",
        full_name: "Test Customer",
        phone: "0771234567",
      },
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
        getUser: mocks.getUser,
        getSession: mocks.getSession,
        updateUser: mocks.updateUser,
        refreshSession: mocks.refreshSession,
      },
      rpc: mocks.rpc,
    });
  });

  it("changes the password, calls the reactivation RPC, and refreshes the customer session", async () => {
    const response = await POST(
      requestWith({ newPassword: "StrongNewPassword123!" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true });
    expect(mocks.updateUser).toHaveBeenCalledWith({
      password: "StrongNewPassword123!",
    });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "reactivate_soft_deleted_customer",
      { p_full_name: "Test Customer", p_phone: "0771234567" },
    );
    expect(mocks.refreshSession).toHaveBeenCalledOnce();
  });

  it("allows password recovery for an account already marked active", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { account_status: "active", deleted_at: null },
      error: null,
    });

    const response = await POST(
      requestWith({ newPassword: "StrongNewPassword123!" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.updateUser).toHaveBeenCalledOnce();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.refreshSession).toHaveBeenCalledOnce();
  });

  it("rejects recovery sessions whose email is not confirmed", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "customer@example.test", email_confirmed_at: null } },
      error: null,
    });

    const response = await POST(
      requestWith({ newPassword: "StrongNewPassword123!" }),
    );

    expect(response.status).toBe(401);
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
