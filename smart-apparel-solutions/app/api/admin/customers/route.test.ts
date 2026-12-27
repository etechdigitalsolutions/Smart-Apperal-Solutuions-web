import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  from: vi.fn(),
  in: vi.fn(),
  limit: vi.fn(),
  order: vi.fn(),
  select: vi.fn(),
  createAnonClient: vi.fn(),
  createServerClient: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  isSupabaseAdminConfigured: vi.fn(),
  isSupabaseConfigured: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  createSupabaseServerClient: mocks.createServerClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAdminClient: mocks.createAdminClient,
  createSupabaseAnonClient: mocks.createAnonClient,
  isSupabaseAdminConfigured: mocks.isSupabaseAdminConfigured,
}));

import { GET } from "./route";

describe("admin customer API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.isSupabaseAdminConfigured.mockReturnValue(true);
    mocks.getUser.mockResolvedValue({
      data: { user: { app_metadata: { account_kind: "customer" } } },
      error: null,
    });
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: "customer-token" } },
      error: null,
    });
    mocks.createServerClient.mockResolvedValue({
      auth: { getUser: mocks.getUser, getSession: mocks.getSession },
    });
  });

  it("does not expose customer records to non-staff users", async () => {
    const response = await GET();

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ success: false });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("returns a safe diagnostic code for local database query failures", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { app_metadata: { account_kind: "staff" } } },
      error: null,
    });
    mocks.limit.mockResolvedValue({
      data: null,
      error: { code: "PGRST205" },
    });
    mocks.select.mockReturnValue({ in: mocks.in });
    mocks.in.mockReturnValue({ order: mocks.order });
    mocks.order.mockReturnValue({ limit: mocks.limit });
    mocks.createAdminClient.mockReturnValue({
      from: mocks.from.mockReturnValue({ select: mocks.select }),
    });

    const response = await GET();

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      success: false,
      diagnostic: "PGRST205",
    });
  });
});
