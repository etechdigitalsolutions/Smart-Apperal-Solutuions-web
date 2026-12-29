"use client";

import { useRef } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/storefront/products/ProductCard";
import SectionHeader from "@/components/storefront/home/SectionHeader";
import type { Product } from "@/types";

type Props = {
  title: string;
  eyebrow?: string;
  products: Product[];
  href?: string;
  loading?: boolean;
  promotionEndsAt?: string;
};

function ProductSkeleton() {
  return (
    <div className="product-carousel-item" aria-hidden="true">
      <div className="product-card product-card-skeleton">
        <span className="skeleton-block skeleton-product-image" />
        <span className="skeleton-block skeleton-product-line" />
        <span className="skeleton-block skeleton-product-line skeleton-product-line-short" />
        <span className="skeleton-block skeleton-product-price" />
      </div>
    </div>
  );
}

export default function ProductCarousel({
  title,
  eyebrow,
  products,
  href,
  loading = false,
  promotionEndsAt,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const visibleProducts = products.slice(0, 24);

  if (!loading && visibleProducts.length === 0) return null;

  function scroll(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const firstItem = track.querySelector<HTMLElement>(".product-carousel-item");
    const amount = firstItem
      ? firstItem.getBoundingClientRect().width + 12
      : track.clientWidth;
    track.scrollBy({
      left: direction * amount * 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <section className="storefront-product-section" aria-label={title}>
      <div className="container">
        <div className="storefront-carousel-heading">
          <SectionHeader title={title} eyebrow={eyebrow} href={href} />
          {!loading && visibleProducts.length > 2 ? (
            <div className="storefront-carousel-controls">
              <button type="button" onClick={() => scroll(-1)} aria-label={`Scroll ${title} products left`}>
                <ChevronLeft size={19} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => scroll(1)} aria-label={`Scroll ${title} products right`}>
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
        <div className="product-carousel-track" ref={trackRef} aria-busy={loading}>
          {loading
            ? Array.from({ length: 6 }, (_, index) => <ProductSkeleton key={index} />)
            : visibleProducts.map((product) => (
                <div className="product-carousel-item" key={product.id}>
                  <ProductCard product={product} promotionEndsAt={promotionEndsAt} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}
