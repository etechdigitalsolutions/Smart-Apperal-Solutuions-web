"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useIsMobileViewport } from "@/hooks/useIsMobileViewport";
import type { ManagedPromotion } from "@/services/imageService";
import type { Product } from "@/types";

type HeroSlide = {
  id: string;
  desktop: string | null;
  mobile: string | null;
  alt: string;
  title: string;
  eyebrow: string;
  href: string;
};

function hasCampaignTitle(value: string) {
  return Boolean(value.trim()) && !/^(promotion|current promotion|hero banner|banner)$/i.test(value.trim());
}

export default function BannerSlideshow({
  promotions,
  products = [],
}: {
  promotions: ManagedPromotion[];
  products?: Product[];
}) {
  const isMobile = useIsMobileViewport();
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());

  const campaignSlides: HeroSlide[] = promotions
    .filter((promotion) => promotion.category === "hero_banner")
    .map((promotion) => {
      const hasTitle = hasCampaignTitle(promotion.name);
      return {
        id: promotion.id,
        desktop: promotion.desktop,
        mobile: promotion.mobile,
        alt: hasCampaignTitle(promotion.alt) ? promotion.alt : "Industrial sewing machines for apparel workshops",
        title: hasTitle ? promotion.name.trim() : "Make every stitch count",
        eyebrow: hasTitle ? "Featured for your workshop" : "Smart machines for serious workshops",
        href: promotion.href || "/products",
      };
    });
  const productSlides: HeroSlide[] = products
    .filter((product) => {
      const source = product.images[0];
      return source && !source.includes("/images/logo/smart-apperal-logo.png");
    })
    .slice(0, 3)
    .map((product) => ({
      id: product.id,
      desktop: product.images[0],
      mobile: product.images[0],
      alt: product.name,
      title: product.name,
      eyebrow: [product.brand, product.modelCode].filter(Boolean).join(" · ") || "Available equipment",
      href: `/products/${product.slug}`,
    }));
  const slides = campaignSlides.length ? campaignSlides : productSlides;

  useEffect(() => {
    if (reducedMotion || isPaused || slides.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isPaused, reducedMotion, slides.length]);

  if (!slides.length) {
    return (
      <section className="hero-empty" aria-label="Smart Apparel Solutions">
        <div className="container hero-empty-inner">
          <div className="hero-empty-copy">
            <p className="eyebrow">The workshop partner</p>
            <h1>Make more.<br /><em>Make it better.</em></h1>
            <p>Industrial sewing, cutting and finishing equipment selected for the people who keep Sri Lanka&apos;s apparel industry moving.</p>
            <Link href="/products" className="btn btn-primary">Explore equipment <ChevronRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="hero-empty-art" aria-hidden="true">
            <ImageIcon size={64} strokeWidth={1.1} />
            <span>Smart Apparel Solutions</span>
          </div>
        </div>
      </section>
    );
  }

  const selectedIndex = activeIndex % slides.length;
  const slide = slides[selectedIndex];
  const image = isMobile ? slide.mobile || slide.desktop : slide.desktop || slide.mobile;
  const imageContent = image && !failedImages.has(slide.id) ? (
    // Supabase banner assets may be remote URLs. Loading the selected hero eagerly avoids a blank first view.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={slide.alt}
      className="hero-carousel-image"
      loading="eager"
      fetchPriority="high"
      decoding="async"
      onError={() => setFailedImages((current) => new Set(current).add(slide.id))}
    />
  ) : (
    <span className="hero-carousel-placeholder" aria-hidden="true">
      <ImageIcon size={42} strokeWidth={1.2} />
      <span>{slide.eyebrow}</span>
    </span>
  );
  const caption = (
    <span className="hero-carousel-caption">
      <small>{slide.eyebrow}</small>
      <strong>{slide.title}</strong>
      {slide.href ? <span className="hero-carousel-cta">Explore equipment <ChevronRight size={16} aria-hidden="true" /></span> : null}
    </span>
  );

  return (
    <section
      className={`hero-carousel${campaignSlides.length ? " hero-carousel-campaign" : " hero-carousel-product"}`}
      aria-label="Featured equipment and promotions"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsPaused(false);
      }}
    >
      <div className="hero-carousel-stage">
        {slide.href.startsWith("/") ? (
          <Link className="hero-carousel-link" href={slide.href} aria-label={slide.title}>
            {imageContent}
            {caption}
          </Link>
        ) : slide.href ? (
          <a className="hero-carousel-link" href={slide.href} aria-label={slide.title}>
            {imageContent}
            {caption}
          </a>
        ) : (
          <div className="hero-carousel-link">
            {imageContent}
            {caption}
          </div>
        )}
        {slides.length > 1 ? (
          <>
            <button type="button" className="hero-carousel-arrow hero-carousel-previous" aria-label="Previous slide" onClick={() => setActiveIndex((index) => (index - 1 + slides.length) % slides.length)}>
              <ChevronLeft size={21} aria-hidden="true" />
            </button>
            <button type="button" className="hero-carousel-arrow hero-carousel-next" aria-label="Next slide" onClick={() => setActiveIndex((index) => (index + 1) % slides.length)}>
              <ChevronRight size={21} aria-hidden="true" />
            </button>
            <div className="hero-carousel-dots" aria-label="Choose a slide">
              {slides.map((item, index) => (
                <button
                  type="button"
                  key={item.id}
                  aria-label={`Show slide ${index + 1}: ${item.title}`}
                  aria-current={index === selectedIndex ? "true" : undefined}
                  className={index === selectedIndex ? "is-active" : ""}
                  onClick={() => setActiveIndex(index)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
