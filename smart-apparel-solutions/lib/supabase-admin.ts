import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabaseKey, getSupabaseUrl } from "@/lib/supabase-server";

function getServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
}

function hasServiceRoleKey(): boolean {
  const key = getServiceRoleKey();
  if (key.startsWith("sb_secret_")) return true;

  const encodedPayload = key.split(".")[1];
  if (!encodedPayload) return false;
  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as { role?: unknown };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

const authOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
};

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(getSupabaseUrl() && hasServiceRoleKey());
}

export function createSupabaseAdminClient() {
  const url = getSupabaseUrl();
  const key = getServiceRoleKey();
  if (!url || !hasServiceRoleKey()) {
    throw new Error("Supabase service-role configuration is required.");
  }
  return createClient(url, key, authOptions);
}

export function createSupabaseAnonClient() {
  const url = getSupabaseUrl();
  const key = getSupabaseKey();
  if (!url || !key) {
    throw new Error("Supabase URL and anon key are required.");
  }
  return createClient(url, key, authOptions);
}
