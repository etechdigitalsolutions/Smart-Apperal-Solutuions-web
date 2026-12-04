import { NextResponse } from "next/server";
import { getPublicImageUrl } from "@/lib/image-url";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

type BannerRow = Record<string, unknown> & {
  image_id?: string;
  storage_path?: string;
  image_path?: string;
  category?: string;
  device_variant?: "all" | "desktop" | "mobile";
  alt_text?: string | null;
  caption?: string | null;
  link_url?: string | null;
  campaign_id?: string | null;
  entity_id?: string | null;
  display_order?: number;
};

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { flag: false, success: false, data: [], message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const upstream = await supabaseFetch("/web_active_banners?select=*");
  if (!upstream.ok) {
    return NextResponse.json(
      { flag: false, success: false, data: [], message: "Unable to load banners." },
      { status: upstream.status },
    );
  }

  const rows = await upstream.json() as BannerRow[];
  const groups = new Map<string, BannerRow[]>();
  for (const row of rows) {
    const category = stringValue(row.category);
    if (category !== "hero_banner" && category !== "promotional") continue;
    const key = `${category}:${stringValue(row.campaign_id || row.entity_id || row.image_id)}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  const data = [...groups.entries()].map(([id, variants]) => {
    const all = variants.find((variant) => variant.device_variant === "all");
    const desktop = variants.find((variant) => variant.device_variant === "desktop") || all;
    const mobile = variants.find((variant) => variant.device_variant === "mobile") || all || desktop;
    const primary = desktop || mobile || variants[0];
    const desktopPath = stringValue(desktop?.storage_path || desktop?.image_path);
    const mobilePath = stringValue(mobile?.storage_path || mobile?.image_path);
    const imagePath = stringValue(primary?.storage_path || primary?.image_path);
    return {
      id,
      name: stringValue(primary?.caption) || stringValue(primary?.alt_text) || "Promotion",
      desktop: getPublicImageUrl(desktopPath || imagePath),
      mobile: getPublicImageUrl(mobilePath || desktopPath || imagePath),
      alt: stringValue(primary?.alt_text) || stringValue(primary?.caption) || "Promotion",
      href: stringValue(primary?.link_url),
      category: stringValue(primary?.category),
      display_order: Number(primary?.display_order ?? 0),
    };
  });

  return NextResponse.json({ flag: true, success: true, data });
}
