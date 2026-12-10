import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";
import { mapProduct, slugify } from "@/lib/catalog-product";

function safeFilterValue(value: string) {
  return value.replace(/[,*%()]/g, " ").trim();
}

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, data: [], message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const params = new URLSearchParams({ select: "*", limit: "200" });
  const search = safeFilterValue(
    request.nextUrl.searchParams.get("q") ?? "",
  );
  if (search) params.set("name", `ilike.*${search}*`);

  const categorySlug = request.nextUrl.searchParams.get("category");
  if (categorySlug) {
    const categoriesResponse = await supabaseFetch(
      "/web_categories?select=category_id,category_name",
    );
    if (!categoriesResponse.ok) {
      return NextResponse.json(
        { success: false, data: [], message: "Unable to load categories." },
        { status: categoriesResponse.status },
      );
    }

    const categories =
      (await categoriesResponse.json()) as Record<string, unknown>[];
    const category = categories.find(
      (row) =>
        slugify(String(row.category_name ?? row.name ?? "")) === categorySlug,
    );
    params.set(
      "category_id",
      `eq.${String(category?.category_id ?? category?.id ?? "-1")}`,
    );
  }

  const brand = safeFilterValue(
    request.nextUrl.searchParams.get("brand") ?? "",
  );
  if (brand) params.set("brand_name", `ilike.*${brand}*`);

  const upstream = await supabaseFetch(`/web_catalogue?${params}`);
  if (!upstream.ok) {
    return NextResponse.json(
      { success: false, data: [], message: "Unable to load products." },
      { status: upstream.status },
    );
  }

  const rows = (await upstream.json()) as Record<string, unknown>[];
  const products = rows.map(mapProduct);
  return NextResponse.json({
    success: true,
    data: products,
    total: products.length,
  });
}
