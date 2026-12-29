import Link from "next/link";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Category } from "@/types";

type Props = {
  category: Category;
  productCount: number;
};

export default function CategoryTile({ category, productCount }: Props) {
  return (
    <Link
      href={`/products?category=${encodeURIComponent(category.slug)}`}
      className="category-tile"
    >
      <span className="category-tile-media">
        {category.image ? (
          <ManagedImage
            src={category.image}
            alt=""
            fill
            sizes="(max-width: 640px) 42vw, 180px"
          />
        ) : (
          <ImageIcon size={30} strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="category-tile-copy">
        <strong>{category.name}</strong>
        <small>{productCount} products</small>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </Link>
  );
}
