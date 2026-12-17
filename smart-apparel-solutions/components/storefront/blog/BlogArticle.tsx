
"use client";

import { useEffect, useState } from "react";
import ManagedImage from "@/components/ui/ManagedImage";
import { listImages } from "@/services/imageService";
import type { BlogPost } from "@/types";
import type { ImageRecord } from "@/types/images";
import { useLanguage } from "@/context/LanguageContext";

export default function BlogArticle({ post }: { post: BlogPost }) {
  const { translate } = useLanguage();

  const [image, setImage] = useState<ImageRecord | null>(null);

  useEffect(() => {
    let active = true;
    listImages({
      category: "blog",
      entityType: "blog",
      entityId: post.slug,
      perPage: 10,
    })
      .then((records) => {
        if (active) setImage(records[0] ?? null);
      })
      .catch((error: unknown) => {
        console.error(
          error instanceof Error
            ? error.message
            : "Unable to load managed blog image."
        );
      });
    return () => {
      active = false;
    };
  }, [post.slug]);

  return (
    <main className="page-shell">
      <article className="container article-content">
        <p className="eyebrow">
          {post.author} · {post.publishedAt}
        </p>

        <h1>{post.title}</h1>

        <p className="article-lede">{post.excerpt}</p>

        <div className="article-image">
          <ManagedImage
            src={image?.public_url || post.coverImage}
            alt={image?.alt_text || post.title}
            fill
            sizes="(max-width: 900px) 100vw, 900px"
          />
        </div>

        <div className="article-copy">
          <p>{post.content}</p>

          <p>
            {translate(
              "For practical advice specific to your operation, share your machine type and fabric with our team. We can help you compare the next step."
            )}
          </p>
        </div>
      </article>
    </main>
  );
}
