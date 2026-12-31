"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const AUTO_SLIDE_MS = 4000;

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

// Card width + gap, cards per view, and number of slides
function measure(track: HTMLDivElement) {
  const items = track.querySelectorAll<HTMLElement>(".product-carousel-item");
  if (!items.length) return null;
  const step = items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : items[0].offsetWidth;
  const perView = Math.max(1, Math.round(track.clientWidth / step));
  return { step, perView, pages: Math.ceil(items.length / perView) };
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
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [paused, setPaused] = useState(false);

  // Keeps the active bar correct after swiping, arrows or auto-slide
  const syncPage = useCallback(() => {
    const track = trackRef.current;
    const size = track && measure(track);
    if (!track || !size) return;
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    setPages(size.pages);
    setPage(atEnd ? size.pages - 1 : Math.round(track.scrollLeft / (size.step * size.perView)));
  }, []);

  const goTo = useCallback((next: number) => {
    const track = trackRef.current;
    const size = track && measure(track);
    if (!track || !size) return;
    const target = (next + size.pages) % size.pages; // loops at both ends
    track.scrollTo({
      left: target * size.perView * size.step,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(syncPage);
    observer.observe(track);
    syncPage();
    return () => observer.disconnect();
  }, [syncPage, loading, visibleProducts.length]);

  useEffect(() => {
    if (loading || paused || reducedMotion || pages < 2) return;
    const timer = window.setTimeout(() => goTo(page + 1), AUTO_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [page, pages, paused, loading, reducedMotion, goTo]);

  if (!loading && visibleProducts.length === 0) return null;

  const showControls = !loading && pages > 1;

  return (
    <section
      className="storefront-product-section"
      aria-label={title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onTouchCancel={() => setPaused(false)}
    >
      <div className="container">
        <div className="storefront-carousel-heading">
          <SectionHeader title={title} eyebrow={eyebrow} href={href} />
          {showControls ? (
            <div className="storefront-carousel-controls">
              <button type="button" onClick={() => goTo(page - 1)} aria-label={`Previous ${title} slide`}>
                <ChevronLeft size={19} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => goTo(page + 1)} aria-label={`Next ${title} slide`}>
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="product-carousel-track" ref={trackRef} onScroll={syncPage} aria-busy={loading}>
          {loading
            ? Array.from({ length: 6 }, (_, index) => <ProductSkeleton key={index} />)
            : visibleProducts.map((product) => (
                <div className="product-carousel-item" key={product.id}>
                  <ProductCard
                    product={product}
                    promotionEndsAt={promotionEndsAt}
                    promotionalPriceFormat
                  />
                </div>
              ))}
        </div>

        {showControls ? (
          <div className="promo-bars">
            {Array.from({ length: pages }, (_, index) => (
              <button
                key={index}
                type="button"
                className={index === page ? "is-active" : ""}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={index === page}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}