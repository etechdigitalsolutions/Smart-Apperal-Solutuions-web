import { getPublicImageUrl, resolveImageUrl } from "@/lib/image-url";

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function mapProduct(row: Record<string, unknown>) {
  const name = String(row.name ?? row.item_name ?? "Unnamed product");
  const price = Number(
    row.retail_price ?? row.live_price ?? row.price ?? row.selling_price ?? 0,
  );
  const stock = Number(
    row.current_stock ??
      row.available_stock ??
      row.stock_quantity ??
      row.stock ??
      row.actual_stock ??
      0,
  );
  const primaryImage = resolveImageUrl(
    typeof row.image_path === "string" ? row.image_path : null,
    typeof row.image_url === "string" ? row.image_url : null,
  );
  const gallery = Array.isArray(row.gallery_paths)
    ? row.gallery_paths
        .filter((path): path is string => typeof path === "string" && path.length > 0)
        .map(getPublicImageUrl)
    : [];
  const images = [...new Set([primaryImage, ...gallery])];

  return {
    id: String(row.item_id ?? row.id ?? ""),
    name,
    slug: slugify(name),
    description: String(row.description ?? ""),
    price,
    comparePrice: Number(row.compare_price ?? row.comparePrice ?? price),
    images,
    category: String(row.category_name ?? row.category ?? "Equipment"),
    condition: "brand_new" as const,
    tags: [],
    brand: String(row.brand_name ?? row.brand ?? "Smart Apparel"),
    modelCode: String(row.item_code ?? row.barcode ?? ""),
    badges: [],
    specs: {},
    stockStatus: stock > 0 ? ("in_stock" as const) : ("out_of_stock" as const),
    stock,
    sku: String(row.item_code ?? row.barcode ?? ""),
    createdAt: String(row.created_at ?? ""),
  };
}
