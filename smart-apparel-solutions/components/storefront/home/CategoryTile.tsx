
import Link from "next/link";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Category } from "@/types";

type Props = {
  category: Category;
  productCount: number;
};

const studioCategoryImages: Record<string, string> = {
  accessories: "/images/studio-categories/accessories.jpg",
  apparel: "/images/studio-categories/apparel.jpg",
  "automated-machines": "/images/studio-categories/automated-machines.jpg",
  "button-attach-machines": "/images/studio-categories/button-attach-machines.jpg",
  "cloth-cutting-machines": "/images/studio-categories/cloth-cutting-machines.jpg",
  "3-thread-overlock-machines": "/images/studio-categories/machine.jpeg",
};

const studioCategoryTitles: Record<string, string> = {
  accessories: "Accessories",
  apparel: "Apparel",
  "automated-machines": "Automated Machines",
  "button-attach-machines": "Button Attach Machines",
  "cloth-cutting-machines": "Cloth Cutting Machines",
};

export default function CategoryTile({ category }: Props) {
  const key = category.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const image = studioCategoryImages[key] || category.image;
  const title = studioCategoryTitles[key] || category.name;

  return (
    <Link
      href={`/products?category=${encodeURIComponent(category.slug)}`}
      className="category-tile"
    >
      <span className="category-tile-media">
        {image && (
          <ManagedImage
            src={image}
            alt={title}
            fill
            sizes="(max-width: 640px) 50vw, 20vw"
            className="category-tile-image"
          />
        )}
      </span>
      <span className="category-tile-copy">
        <strong>{title}</strong>
      </span>
    </Link>
  );
}
