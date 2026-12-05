import { notFound } from "next/navigation";
import BlogArticle from "@/components/storefront/blog/BlogArticle";
import { blogPosts } from "@/data/blog";

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = blogPosts.find((item) => item.slug === slug);
  if (!post) notFound();
  return <BlogArticle post={post} />;
}
