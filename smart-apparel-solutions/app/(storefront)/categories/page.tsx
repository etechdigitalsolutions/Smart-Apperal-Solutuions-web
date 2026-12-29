"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchCategories } from "@/lib/api/catalog";
import type { Category } from "@/types";
import { useLanguage } from "@/context/LanguageContext";

export default function CategoriesPage() {
  const { translate } = useLanguage();
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((items) => { if (active) setLiveCategories(items); })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load categories.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  
  return (
    <main className="page-shell">
      <div className="container">
        <div className="page-heading">
          <p className="eyebrow">
            {translate("Browse by category")}
          </p>

          <h1>{translate("Find the products you need")}</h1>

          <p>
            {translate(
              "Explore the live catalogue categories and their available products."
            )}
          </p>
        </div>

        {isLoading ? (
          <div className="empty-state">
            <p>{translate("Loading live categories...")}</p>
          </div>
        ) : error ? (
          <div className="empty-state" role="alert">
            <h2>{translate("Categories unavailable")}</h2>
            <p>{translate(error)}</p>
          </div>
        ) : liveCategories.length ? (
          <div className="category-directory">
            {liveCategories.map((category) => (
              <article
                key={category.id}
                className="page-card category-directory-card"
              >
                <p className="eyebrow">
                  {translate(
                    category.children?.length
                      ? "Product family"
                      : "Shop category"
                  )}
                </p>

                <h2>{translate(category.name)}</h2>

                <p>
                  {category.description ? translate(category.description) : ""}
                </p>

                <Link
                  href={`/categories/${category.slug}`}
                  className="link-arrow"
                >
                  {translate("Explore category")}
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>{translate("No categories available")}</h2>
            <p>
              {translate("There are no active categories to display.")}
            </p>
          </div>
        )}
      </div>
    </main>
  );

}
