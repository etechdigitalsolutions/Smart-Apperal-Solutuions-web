"use client";

import { useEffect, useState } from "react";
import ManagedImage from "@/components/ui/ManagedImage";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport";
import { selectHomepageGalleryImages } from "@/services/imageService";
import type { HomepageGalleryImage } from "@/types/images";

export default function HeroSlideshow({
  images,
  loading,
}: {
  images: HomepageGalleryImage[];
  loading: boolean;
}) {
  const isMobile = useIsMobileViewport();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(() => new Set());
  const slides = selectHomepageGalleryImages(images, isMobile)
    .filter((banner) => !failedImageIds.has(banner.image_id));
  const selectedIndex = slides.length ? activeIndex % slides.length : 0;

  useEffect(() => {
    if (isPaused || slides.length < 2) return;

    const intervalId = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [isPaused, slides.length]);

  if (!loading && !slides.length) return null;

  return (
    <div
      className="home-hero-image"
      role="region"
      aria-label="Hero banner slideshow"
      aria-busy={loading && !slides.length}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      {slides.map((slide, index) => (
        <ManagedImage
          key={slide.image_id}
          src={slide.public_url}
          alt={slide.alt_text || "Promotional banner"}
          fill
          priority={index === 0}
          sizes="(max-width: 900px) 100vw, 60vw"
          className={`hero-slide-image${index === selectedIndex ? " is-active" : ""}`}
          onImageError={() => {
            setFailedImageIds((current) => new Set(current).add(slide.image_id));
          }}
        />
      ))}
      <div className="hero-slide-controls" aria-label="Hero slideshow controls">
        {slides.map((slide, index) => (
          <button
            key={slide.image_id}
            type="button"
            className={index === selectedIndex ? "is-active" : ""}
            aria-label={`Show banner ${index + 1}`}
            aria-pressed={index === selectedIndex}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </div>
  );
}
