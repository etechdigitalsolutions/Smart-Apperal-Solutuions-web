import { NextRequest } from "next/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  anonSignInWithPassword: vi.fn(),
  anonSignOut: vi.fn(),
  clearCookie: vi.fn(),
  cookies: vi.fn(),
  createAnonClient: vi.fn(),
  createServerClient: vi.fn(),
  customerSessionFromAuth: vi.fn(),
  getAccountKind: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  localSignOut: vi.fn(),
  rpc: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("@/lib/supabase-server", () => ({
  createSupabaseServerClient: mocks.createServerClient,
  customerSessionFromAuth: mocks.customerSessionFromAuth,
  getAccessTokenAccountKind: mocks.getAccountKind,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAnonClient: mocks.createAnonClient,
}));

import { POST } from "./route";

function requestWith(
  body: unknown,
  origin = "https://store.example",
): NextRequest {
  return new NextRequest("https://store.example/api/account/delete", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: JSON.stringify(body),
  });
}

describe("soft-delete account API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://store.example");

    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.getAccountKind.mockReturnValue("customer");
    mocks.getUser.mockResolvedValue({
      data: {
        user: { id: "auth-user-1", email: "customer@example.test" },
      },
      error: null,
    });
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: "customer-access-token" } },
      error: null,
    });
    mocks.customerSessionFromAuth.mockResolvedValue({
      id: "auth-user-1",
      customerId: "website-customer-1",
      email: "customer@example.test",
      name: "Test Customer",
    });
    mocks.anonSignInWithPassword.mockResolvedValue({
      data: {
        user: { id: "auth-user-1" },
        session: { access_token: "verification-access-token" },
      },
      error: null,
    });
    mocks.anonSignOut.mockResolvedValue({ error: null });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.localSignOut.mockResolvedValue({ error: null });
    mocks.cookies.mockResolvedValue({
      getAll: () => [
        { name: "sb-project-auth-token", value: "session" },
        { name: "theme", value: "dark" },
      ],
      delete: mocks.clearCookie,
    });
    mocks.createServerClient.mockResolvedValue({
      auth: {
        getUser: mocks.getUser,
        getSession: mocks.getSession,
        updateUser: mocks.updateUser,
        signOut: mocks.localSignOut,
      },
      rpc: mocks.rpc,
    });
    mocks.createAnonClient.mockReturnValue({
      auth: {
        signInWithPassword: mocks.anonSignInWithPassword,
        signOut: mocks.anonSignOut,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("verifies the password, soft-deletes the account, invalidates credentials, and clears auth cookies", async () => {
    const response = await POST(
      requestWith({
        currentPassword: "Correct current password",
        reason: "  No longer needed  ",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      message:
        "Your account has been deleted. Your order history is preserved, and you can restore your account anytime by verifying your email.",
    });
    expect(mocks.anonSignInWithPassword).toHaveBeenCalledWith({
      email: "customer@example.test",
      password: "Correct current password",
    });
    expect(mocks.anonSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.rpc).toHaveBeenCalledWith("soft_delete_customer_account", {
      p_reason: "No longer needed",
    });
    expect(mocks.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        password: expect.stringMatching(/^[a-f0-9]{64}Aa1!$/),
      }),
    );
    expect(mocks.localSignOut).toHaveBeenNthCalledWith(1, {
      scope: "global",
    });
    expect(mocks.localSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.clearCookie).toHaveBeenCalledWith("sb-project-auth-token");
    expect(mocks.clearCookie).not.toHaveBeenCalledWith("theme");
  });

  it("rejects a wrong current password before calling the soft-delete RPC", async () => {
    mocks.anonSignInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });

    const response = await POST(
      requestWith({ currentPassword: "wrong-password" }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "INVALID_PASSWORD",
      message: "Current password is incorrect.",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("accepts the public forwarded origin when the configured site URL is stale", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://old-store.example");
    const request = new NextRequest(
      "http://internal.railway:8080/api/account/delete",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://smart-apperal.up.railway.app",
          "x-forwarded-host": "smart-apperal.up.railway.app",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({
          currentPassword: "Correct current password",
        }),
      },
    );

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("soft_delete_customer_account", {
      p_reason: null,
    });
  });

  it("does not delete the account when the temporary verification session cannot be cleared", async () => {
    mocks.anonSignOut.mockResolvedValue({
      error: { code: "SESSION_CLEANUP_FAILED" },
    });

    const response = await POST(
      requestWith({ currentPassword: "Correct current password" }),
    );

    expect(response.status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("rejects cross-origin requests before touching authentication", async () => {
    const response = await POST(
      requestWith(
        { currentPassword: "Correct current password" },
        "https://attacker.example",
      ),
    );

    expect(response.status).toBe(403);
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });

  it("requires an active customer token and session", async () => {
    mocks.getAccountKind.mockReturnValue("none");

    const response = await POST(
      requestWith({ currentPassword: "Correct current password" }),
    );

    expect(response.status).toBe(401);
    expect(mocks.anonSignInWithPassword).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not clear the session when the soft-delete RPC fails", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "RPC_ERROR" },
    });

    const response = await POST(
      requestWith({ currentPassword: "Correct current password" }),
    );

    expect(response.status).toBe(500);
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.localSignOut).not.toHaveBeenCalled();
    expect(mocks.clearCookie).not.toHaveBeenCalled();
  });
});
