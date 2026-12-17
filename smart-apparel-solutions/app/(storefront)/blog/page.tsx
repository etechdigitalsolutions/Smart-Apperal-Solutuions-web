
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { blogPosts } from "@/data/blog";
import ManagedImage from "@/components/ui/ManagedImage";
import { listImages } from "@/services/imageService";
import type { ImageRecord } from "@/types/images";
import { useLanguage } from "@/context/LanguageContext";

export default function BlogPage() {
  const { translate } = useLanguage();

  const [images, setImages] = useState<ImageRecord[]>([]);
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    let active = true;
    listImages({ category: "blog", perPage: 100 })
      .then((records) => {
        if (active) setImages(records);
      })
      .catch((error: unknown) => {
        if (active)
          setImageError(
            error instanceof Error
              ? error.message
              : "Unable to load managed blog images."
          );
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page-shell">
      <div className="container">
        <div className="page-heading">
          <p className="eyebrow">{translate("Guides & news")}</p>
          <h1>{translate("Useful knowledge for busy workshops")}</h1>
          <p>
            {translate(
              "Practical guidance on machine selection, maintenance and production planning."
            )}
          </p>
        </div>

        {imageError ? (
          <p className="form-error-text" role="status">
            {translate(
              "Managed blog images are unavailable; showing the fallback image."
            )}
          </p>
        ) : null}

        <div className="blog-grid">
          {blogPosts.map((post) => {
            const image = images.find(
              (record) =>
                record.entity_id === post.slug ||
                record.entity_id === post.id
            );

            return (
              <article key={post.id} className="product-card">
                <div className="product-media">
                  <ManagedImage
                    src={image?.public_url || post.coverImage}
                    alt={image?.alt_text || post.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>

                <div className="product-body">
                  <p className="product-brand">
                    {post.author} · {post.publishedAt}
                  </p>
                  <h2>{post.title}</h2>
                  <p>{post.excerpt}</p>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="link-arrow"
                  >
                    {translate("Read guide")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
