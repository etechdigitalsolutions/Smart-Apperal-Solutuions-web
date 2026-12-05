"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminPanel from "@/components/admin/AdminPanel";
import ManagedImage from "@/components/ui/ManagedImage";
import { fetchCategories } from "@/lib/api/catalog";
import type { Category } from "@/types";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load categories.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <AdminPanel
      title="Category image management"
      description="Review category cover images and manage their Supabase image records."
    >
      {loading ? <p role="status">Loading categories...</p> : null}
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {!loading && !error && !categories.length ? (
        <p className="empty-state">No categories are available.</p>
      ) : null}
      <div className="admin-category-images">
        {categories.map((category) => (
          <article className="page-card admin-category-image" key={category.id}>
            <ManagedImage
              src={category.image}
              alt={category.name}
              width={180}
              height={120}
            />
            <div>
              <h2>{category.name}</h2>
              <p>{category.description}</p>
              <Link
                className="btn btn-small-outline"
                href={`/admin/images?entity_type=category&entity_id=${encodeURIComponent(category.id)}&category=category`}
              >
                Manage category images
              </Link>
            </div>
          </article>
        ))}
      </div>
    </AdminPanel>
  );
}
