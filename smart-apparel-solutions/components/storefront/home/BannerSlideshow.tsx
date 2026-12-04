"use client";

import { useEffect, useState } from "react";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport";
import type { ManagedPromotion } from "@/services/imageService";

export default function BannerSlideshow({ promotions }: { promotions: ManagedPromotion[] }) {
  const isMobile = useIsMobileViewport();
  const slides = promotions.filter(
    (promotion) =>
      promotion.category === "hero_banner" &&
      (isMobile ? promotion.mobile : promotion.desktop),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || slides.length < 2) return;
    const id = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [isPaused, slides.length]);

  if (!slides.length) return null;
  const selectedIndex = activeIndex % slides.length;

  return (
    <section
      className="banner-slideshow"
      aria-label="Promotional banner slideshow"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="banner-track">
        {slides.map((slide, index) => {
          const imageSource = isMobile ? slide.mobile : slide.desktop;
          const image = (
              <img
                src={imageSource || FALLBACK_IMAGE_URL}
                alt={slide.alt}
                className="banner-img"
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                onError={(event) => {
                  event.currentTarget.src = FALLBACK_IMAGE_URL;
                }}
              />
          );
          return (
            <div
              key={slide.id}
              className={`banner-slide${index === selectedIndex ? " is-active" : ""}`}
              aria-hidden={index !== selectedIndex}
            >
              {slide.href ? (
                <a href={slide.href} aria-label={slide.name}>{image}</a>
              ) : image}
            </div>
          );
        })}
      </div>
      {slides.length > 1 ? (
        <div className="banner-dots" aria-label="Slideshow controls">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              className={index === selectedIndex ? "is-active" : ""}
              aria-label={`Show slide ${index + 1}: ${slide.alt}`}
              aria-pressed={index === selectedIndex}
              onClick={() => setActiveIndex(index)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
