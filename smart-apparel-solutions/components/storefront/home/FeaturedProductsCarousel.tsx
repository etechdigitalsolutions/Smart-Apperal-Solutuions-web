"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/storefront/products/ProductCard";
import type { Product } from "@/types";

export default function FeaturedProductsCarousel({ products }: { products: Product[] }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const touchStart = useRef<number | null>(null);
  const slides = Array.from({ length: Math.ceil(products.slice(0, 12).length / 4) }, (_, index) =>
    products.slice(0, 12).slice(index * 4, index * 4 + 4),
  );

  if (!products.length) return null;
  const safeIndex = activeSlide % slides.length;
  const showPrevious = () => setActiveSlide((index) => (index - 1 + slides.length) % slides.length);
  const showNext = () => setActiveSlide((index) => (index + 1) % slides.length);

  return (
    <section className="section featured-products-section" aria-labelledby="featured-products-heading">
      <div className="container">
        <div className="featured-products-heading">
          <div>
            <p className="eyebrow">Featured products</p>
            <h2 id="featured-products-heading">Promotional picks</h2>
          </div>
          {slides.length > 1 ? (
            <div className="featured-products-controls">
              <button type="button" onClick={showPrevious} aria-label="Previous featured products">
                <ChevronLeft size={20} />
              </button>
              <button type="button" onClick={showNext} aria-label="Next featured products">
                <ChevronRight size={20} />
              </button>
            </div>
          ) : null}
        </div>
        <div
          className="featured-products-track"
          onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
          onTouchEnd={(event) => {
            if (touchStart.current === null) return;
            const end = event.changedTouches[0]?.clientX ?? touchStart.current;
            const distance = end - touchStart.current;
            if (Math.abs(distance) > 45) {
              if (distance < 0) showNext();
              else showPrevious();
            }
            touchStart.current = null;
          }}
        >
          {slides[safeIndex].map((product) => (
            <div className="featured-product-slide" key={product.id}>
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
