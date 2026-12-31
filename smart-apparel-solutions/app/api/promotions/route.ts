import { NextResponse } from "next/server";
import { FALLBACK_IMAGE_URL, getPublicImageUrl } from "@/lib/image-url";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";
import type {
  HeroBannerRecord,
  PublicHeroBannerRecord,
} from "@/types/images";

const HERO_BANNER_FIELDS = [
  "image_id",
  "storage_path",
  "file_name",
  "alt_text",
  "caption",
  "link_url",
  "entity_type",
  "entity_id",
  "display_order",
  "width",
  "height",
  "device_variant",
  "promo_start_at",
  "promo_end_at",
  "created_at",
].join(",");

function isScheduledNow(record: HeroBannerRecord, now: number): boolean {
  const startsAt = record.promo_start_at ? Date.parse(record.promo_start_at) : null;
  const endsAt = record.promo_end_at ? Date.parse(record.promo_end_at) : null;
  return (
    (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now)) &&
    (endsAt === null || (Number.isFinite(endsAt) && endsAt >= now))
  );
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { flag: false, success: false, data: [], banners: [], message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const params = new URLSearchParams({
    select: HERO_BANNER_FIELDS,
    category: "eq.hero_banner",
    is_active: "eq.true",
    is_public: "eq.true",
    order: "display_order.asc,created_at.desc",
  });

  let upstream: Response;
  try {
    upstream = await supabaseFetch(`/website_images?${params}`);
  } catch (error) {
    console.error("[promotions] Supabase request failed", {
      error: error instanceof Error ? error.message : "Unknown server error",
    });
    return NextResponse.json(
      { flag: false, success: false, data: [], banners: [], message: "Unable to load banners." },
      { status: 502 },
    );
  }
  if (!upstream.ok) {
    return NextResponse.json(
      { flag: false, success: false, data: [], banners: [], message: "Unable to load banners." },
      { status: upstream.status },
    );
  }

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch {
    console.error("[promotions] Supabase returned an invalid banner response", {
      status: upstream.status,
    });
    return NextResponse.json(
      { flag: false, success: false, data: [], banners: [], message: "Unable to load banners." },
      { status: 502 },
    );
  }
  if (!Array.isArray(payload)) {
    console.error("[promotions] Supabase returned an invalid banner response", {
      status: upstream.status,
    });
    return NextResponse.json(
      { flag: false, success: false, data: [], banners: [], message: "Unable to load banners." },
      { status: 502 },
    );
  }

  const now = Date.now();
  const banners: PublicHeroBannerRecord[] = (payload as HeroBannerRecord[])
    .filter((record) => record.storage_path.trim() && isScheduledNow(record, now))
    .map((record) => ({
      ...record,
      public_url: getPublicImageUrl(record.storage_path),
    }))
    .filter((record) => record.public_url !== FALLBACK_IMAGE_URL);
  const groups = new Map<string, PublicHeroBannerRecord[]>();
  for (const banner of banners) {
    const key = `hero_banner:${banner.entity_id || banner.image_id}`;
    groups.set(key, [...(groups.get(key) ?? []), banner]);
  }

  const data = [...groups.entries()].map(([id, variants]) => {
    const all = variants.find((variant) => variant.device_variant === "all");
    const desktop = variants.find((variant) => variant.device_variant === "desktop") || all;
    const mobile = variants.find((variant) => variant.device_variant === "mobile") || all;
    const primary = desktop || mobile || variants[0];
    return {
      id,
      name: primary.caption || primary.alt_text || "Promotion",
      desktop: desktop?.public_url || null,
      mobile: mobile?.public_url || null,
      alt: primary.alt_text || primary.caption || "Promotion",
      href: primary.link_url || "",
      category: "hero_banner" as const,
      display_order: primary.display_order,
    };
  });

  return NextResponse.json({ flag: true, success: true, data, banners });
}
