import AdminPanel from "@/components/admin/AdminPanel";
import EntityImageManager from "@/components/admin/EntityImageManager";
import type { ImageCategory } from "@/types/images";

const imageCategories: ImageCategory[] = [
  "product",
  "product_gallery",
  "product_thumbnail",
  "featured_product_card",
  "workshop_hero",
  "category",
  "subcategory",
  "brand",
  "blog",
  "homepage",
  "misc",
];

type SearchParams = {
  entity_type?: string;
  entity_id?: string;
  category?: string;
};

export default async function AdminImagesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const category = imageCategories.includes(params.category as ImageCategory)
    ? params.category as ImageCategory
    : "product";

  return (
    <AdminPanel
      title="Image management"
      description="Manage product, category, featured-card, workshop-hero and homepage images through Supabase Storage."
    >
      <EntityImageManager
        initialEntityType={
          params.entity_type ||
          (category === "featured_product_card"
            ? "featured_product"
            : category === "workshop_hero"
              ? "workshop_hero"
              : "product")
        }
        initialEntityId={params.entity_id || ""}
        initialCategory={category}
      />
    </AdminPanel>
  );
}
