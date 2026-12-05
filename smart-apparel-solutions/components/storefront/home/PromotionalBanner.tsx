"use client";

import { useEffect, useState } from "react";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport";
import type { ManagedPromotion } from "@/services/imageService";

export default function PromotionalBanner({ promotions }: { promotions: ManagedPromotion[] }) {
  const isMobile = useIsMobileViewport();
  const visiblePromotions = promotions.filter(
    (promotion) =>
      promotion.category === "promotional" &&
      (isMobile ? promotion.mobile : promotion.desktop),
  );
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (visiblePromotions.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % visiblePromotions.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [visiblePromotions.length]);

  if (visiblePromotions.length === 0) return null;

  const selectedIndex = activeSlide % visiblePromotions.length;
  const banner = visiblePromotions[selectedIndex];
  const imageSource = isMobile ? banner.mobile : banner.desktop;
  const image = (
    <>
      <img
        src={imageSource || FALLBACK_IMAGE_URL}
        alt={banner.alt}
        className="promo-slider-image"
        loading="eager"
        decoding="async"
        onError={(event) => {
          event.currentTarget.src = FALLBACK_IMAGE_URL;
        }}
      />
    </>
  );

  return (
    <section className="promo-slider" aria-label="Brand promotions">
      <div className="promo-slider-frame">
        {banner.href ? (
          <a href={banner.href} aria-label={banner.name}>
            {image}
          </a>
        ) : (
          image
        )}

        {visiblePromotions.length > 1 ? (
          <div className="promo-slider-dots" aria-label="Choose promotion">
            {visiblePromotions.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`promo-slider-dot${index === selectedIndex ? " active" : ""}`}
                onClick={() => setActiveSlide(index)}
                aria-label={`Show ${item.name} banner`}
                aria-current={index === selectedIndex ? "true" : undefined}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
