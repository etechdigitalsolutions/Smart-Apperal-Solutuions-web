import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase-server";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isSupabaseConfigured()) redirect("/admin/login");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect("/admin/login?returnTo=%2Fadmin%2Fdashboard");
  }
  if (data.user.app_metadata?.account_kind !== "staff") {
    redirect("/admin/unauthorized");
  }

  return children;
}
