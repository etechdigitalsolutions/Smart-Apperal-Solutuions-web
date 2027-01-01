import { NextResponse } from "next/server";
import { mapProduct } from "@/lib/catalog-product";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const upstream = await supabaseFetch("/web_catalogue?select=*&limit=200");
  if (!upstream.ok) {
    return NextResponse.json({ success: false, message: "Unable to load product." }, { status: upstream.status });
  }
  const rows = (await upstream.json()) as Record<string, unknown>[];
  const product = rows
    .map(mapProduct)
    .find((item) => item.slug === slug || item.id === slug);
  if (!product) {
    return NextResponse.json({ success: false, message: "Product not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: product });
}
