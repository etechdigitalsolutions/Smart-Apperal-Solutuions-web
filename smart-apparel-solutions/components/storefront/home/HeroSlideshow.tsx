"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ManagedImage from "@/components/ui/ManagedImage";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport";
import { selectHomepageGalleryImages } from "@/services/imageService";
import type { HomepageGalleryImage } from "@/types/images";

export default function HeroSlideshow({
  images,
  loading,
  productNames = {},
}: {
  images: HomepageGalleryImage[];
  loading: boolean;
  productNames?: Record<string, string>;
}) {
  const isMobile = useIsMobileViewport();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const slides = selectHomepageGalleryImages(images, isMobile, now)
    .filter((banner) => !failedImageIds.has(banner.image_id));
  const selectedIndex = slides.length ? activeIndex % slides.length : 0;

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(clock);
  }, []);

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
      {slides.map((slide, index) => {
        const isActive = index === selectedIndex;
        const productName = slide.entity_id
          ? productNames[slide.entity_id]
          : undefined;
        const href =
          slide.link_url ||
          (slide.entity_id
            ? `/products/${encodeURIComponent(slide.entity_id)}`
            : "/products");
        return (
          <Link
            key={slide.image_id}
            href={href}
            className={`hero-slide-link${isActive ? " is-active" : ""}`}
            aria-hidden={!isActive}
            tabIndex={isActive ? 0 : -1}
          >
            <ManagedImage
              src={slide.public_url}
              alt={slide.alt_text || productName || ""}
              fill
              priority={index === 0}
              sizes="(max-width: 900px) 100vw, 60vw"
              className={`hero-slide-image${isActive ? " is-active" : ""}`}
              onImageError={() => {
                setFailedImageIds((current) => new Set(current).add(slide.image_id));
              }}
            />
            <span className="hero-slide-content">
              <span className="hero-slide-caption">
                {slide.caption || "Available now"}
              </span>
              {slide.alt_text || productName ? (
                <strong className="hero-slide-title">
                  {slide.alt_text || productName}
                </strong>
              ) : null}
              <span className="hero-slide-counter">
                {String(index + 1).padStart(2, "0")} /{" "}
                {String(slides.length).padStart(2, "0")}
              </span>
            </span>
          </Link>
        );
      })}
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
