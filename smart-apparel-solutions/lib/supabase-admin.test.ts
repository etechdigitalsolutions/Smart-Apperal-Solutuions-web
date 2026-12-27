import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getSupabaseKey: vi.fn(),
  getSupabaseUrl: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient,
}));
vi.mock("@/lib/supabase-server", () => ({
  getSupabaseKey: mocks.getSupabaseKey,
  getSupabaseUrl: mocks.getSupabaseUrl,
}));

import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "./supabase-admin";

function jwtWithRole(role: string): string {
  const payload = Buffer.from(JSON.stringify({ role })).toString("base64url");
  return `header.${payload}.signature`;
}

describe("Supabase admin configuration", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    mocks.getSupabaseUrl.mockReturnValue("https://project.supabase.co");
    mocks.createClient.mockReturnValue({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("rejects an anon JWT used as the service-role key", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", jwtWithRole("anon"));

    expect(isSupabaseAdminConfigured()).toBe(false);
    expect(() => createSupabaseAdminClient()).toThrow(
      "Supabase service-role configuration is required.",
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("accepts a service-role JWT", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", jwtWithRole("service_role"));

    expect(isSupabaseAdminConfigured()).toBe(true);
    expect(createSupabaseAdminClient()).toEqual({});
    expect(mocks.createClient).toHaveBeenCalledOnce();
  });
});
