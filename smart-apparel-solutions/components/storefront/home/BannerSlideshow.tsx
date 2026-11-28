"use client";

import { useEffect, useState } from "react";

type BannerSlide = {
  desktopSrc: string;
  mobileSrc: string;
  alt: string;
};

const slides: BannerSlide[] = [
  {
    desktopSrc: "/images/banners/bruce-desktop.jpeg",
    mobileSrc: "/images/banners/bruce-mobile.jpeg",
    alt: "Bruce Banner",
  },
  {
    desktopSrc: "/images/banners/worlden-desktop.jpeg",
    mobileSrc: "/images/banners/worlden-mobile.jpeg",
    alt: "Worlden Banner",
  },
];

export default function BannerSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || slides.length < 2) return;
    const id = window.setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [isPaused]);

  return (
    <section
      className="banner-slideshow"
      aria-label="Promotional banner slideshow"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="banner-track">
        {slides.map((slide, index) => (
          <div
            key={`banner-${index}`}
            className={`banner-slide${index === activeIndex ? " is-active" : ""}`}
            aria-hidden={index !== activeIndex}
          >
            {/* <picture> swaps desktop ↔ mobile automatically */}
            <picture>
              <source media="(max-width: 767px)" srcSet={slide.mobileSrc} />
              <img
                src={slide.desktopSrc}
                alt={slide.alt}
                className="banner-img"
              />
            </picture>
          </div>
        ))}
      </div>

      {/* Dot controls */}
      <div className="banner-dots" aria-label="Slideshow controls">
        {slides.map((slide, index) => (
          <button
            key={`banner-dot-${index}`}
            type="button"
            className={index === activeIndex ? "is-active" : ""}
            aria-label={`Show slide ${index + 1}: ${slide.alt}`}
            aria-pressed={index === activeIndex}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </section>
  );
}
