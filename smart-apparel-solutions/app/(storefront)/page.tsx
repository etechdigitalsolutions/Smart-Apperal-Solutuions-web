"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import HeroSlideshow from "@/components/storefront/home/HeroSlideshow";
import BannerSlideshow from "@/components/storefront/home/BannerSlideshow";
import WhatDoYouSew from "@/components/storefront/home/WhatDoYouSew";
import { ChevronRight } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/api/catalog";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import {
  fetchHomepageGalleryImages,
  fetchPromotions,
  listImages,
  type ManagedPromotion,
} from "@/services/imageService";
import type { Category, Product } from "@/types";
import type { HomepageGalleryImage, ImageRecord } from "@/types/images";
import ManagedImage from "@/components/ui/ManagedImage";
import FeaturedDealsBanner from "@/components/storefront/home/FeaturedDealsBanner";
import ProductCarousel from "@/components/storefront/home/ProductCarousel";
import CategoryTile from "@/components/storefront/home/CategoryTile";
import "@/styles/homepage-reference.css";


type FeaturedCampaign = {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
};


const applications = [
  {
    title: "Cutting & Preparation",
    copy: "Tools that keep every cut accurate and efficient.",
    tag: "cutting",
    image: "/images/homepage-categories/cutting-preparation.jpg",
  },
  {
    title: "Sewing & Construction",
    copy: "Single needle, overlock and interlock systems.",
    tag: "sewing-machines",
    image: "/images/homepage-categories/sewing-construction.jpg",
  },
  {
    title: "Embroidery & Detail",
    copy: "Bring precision and personality to every piece.",
    tag: "embroidery",
    image: "/images/homepage-categories/embroidery-detail.jpg",
  },
  {
    title: "Finishing & Pressing",
    copy: "A polished finish for every production line.",
    tag: "ironing-finishing",
    image: "/images/homepage-categories/finishing-pressing.jpg",
  },
];


const toCategorySlug = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function productMatchesCategory(product: Product, category: Category) {
  const productCategory = toCategorySlug(product.category);
  const categoryNames = [toCategorySlug(category.name), toCategorySlug(category.slug)];
  return categoryNames.some((name) => productCategory === name || productCategory.includes(name));
}

export default function HomePage() {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [promotions, setPromotions] = useState<ManagedPromotion[]>([]);
  const [heroGalleryImages, setHeroGalleryImages] = useState<HomepageGalleryImage[]>([]);
  const [heroGalleryLoading, setHeroGalleryLoading] = useState(true);
  const [homepageImages, setHomepageImages] = useState<ImageRecord[]>([]);
  const [brandImages, setBrandImages] = useState<ImageRecord[]>([]);
  const [featuredCampaign, setFeaturedCampaign] = useState<FeaturedCampaign | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const { translate } = useLanguage();

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchProducts(), fetchCategories()])
      .then(([nextProducts, nextCategories]) => {
        if (!active) return;
        setLiveProducts(nextProducts);
        setLiveCategories(nextCategories);
      })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : "The live catalogue is unavailable.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/featured-products", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load featured products.");
        return result.data as { campaign: FeaturedCampaign | null; products: Product[] };
      })
      .then((featured) => {
        if (!active) return;
        setFeaturedCampaign(featured.campaign);
        setFeaturedProducts(featured.products.slice(0, 12));
      })
      .catch((error: unknown) => {
        if (active) console.error(error instanceof Error ? error.message : "Unable to load featured products.");
      })
      .finally(() => {
        if (active) setFeaturedLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchHomepageGalleryImages()
      .then((items) => {
        if (active) setHeroGalleryImages(items);
      })
      .catch((error: unknown) => {
        if (active && process.env.NODE_ENV !== "production") {
          console.error("[home] Unable to load product gallery images.", error);
        }
      })
      .finally(() => {
        if (active) setHeroGalleryLoading(false);
      });
    fetchPromotions()
      .then((items) => {
        if (active) {
          setPromotions(items.promotions);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          console.error(error instanceof Error ? error.message : "Unable to load promotions.");
        }
      });
    
    listImages({ category: "brand", perPage: 100 })
      .then((items) => {
        if (active) setBrandImages(items);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error(error instanceof Error ? error.message : "Unable to load brand images.");
        }
      });
    return () => { active = false; };
  }, []);

  const collections = useMemo(
    () => liveCategories
      .filter((category) => liveProducts.some((product) => productMatchesCategory(product, category)))
      .slice(0, 5),
    [liveCategories, liveProducts],
  );
  const heroProductNames = useMemo(
    () => Object.fromEntries(liveProducts.map((product) => [product.id, product.name])),
    [liveProducts],
  );
  const collectionCounts = useMemo(
    () => new Map(collections.map((category) => [
      category.slug,
      liveProducts.filter((product) => productMatchesCategory(product, category)).length,
    ])),
    [collections, liveProducts],
  );
  const campaignEnd = featuredCampaign?.promo_end_at
    ? Date.parse(featuredCampaign.promo_end_at)
    : Number.NaN;
  const campaignStart = featuredCampaign?.promo_start_at
    ? Date.parse(featuredCampaign.promo_start_at)
    : Number.NaN;
  const hasValidCampaignStart =
    featuredCampaign?.promo_start_at == null || Number.isFinite(campaignStart);
  const campaignAvailable = currentTime !== null && Boolean(
    featuredCampaign?.is_published &&
    hasValidCampaignStart &&
    Number.isFinite(campaignEnd) &&
    campaignEnd > currentTime &&
    (!Number.isFinite(campaignStart) || campaignStart < campaignEnd),
  );
  const campaignActive = campaignAvailable &&
    currentTime !== null &&
    (featuredCampaign?.promo_start_at == null || campaignStart <= currentTime);
  const brandLogos = brandImages.slice(0, 8);

  return (
    <div className="homepage-reference">
      <BannerSlideshow promotions={promotions} />

      
      {(featuredProducts.length > 0 && campaignActive) || featuredLoading ? (
        <ProductCarousel
          title="Promotional picks"
          eyebrow="Featured products"
          products={campaignActive ? featuredProducts : []}
          loading={featuredLoading}
          promotionEndsAt={campaignActive ? featuredCampaign?.promo_end_at ?? undefined : undefined}
        />
      ) : null}

      <section className="home-hero">
        <div className="container home-hero-grid">
          <div className="home-hero-copy">
            <p className="eyebrow">{translate("The workshop partner")}</p>

            <h1>
              {translate("Make more.")}
              <br />
              <em>{translate("Make it better.")}</em>
            </h1>

            <p className="hero-lede">
              {translate("Industrial sewing, cutting and finishing equipment selected")}
              <br className="hero-lede-break" />
              {translate("for the people who keep Sri Lanka's apparel industry moving.")}
            </p>

            <div className="hero-actions">
              <Link href="/products" className="btn btn-primary">
                {translate("Explore equipment")} <span>↗</span>
              </Link>
              <Link href="/services-repair" className="text-link">
                {translate("Talk to a specialist")} <span>↗</span>
              </Link>
            </div>

            
          </div>
          <HeroSlideshow
            images={heroGalleryImages}
            loading={heroGalleryLoading}
            productNames={heroProductNames}
          />
        </div>
      </section>

      <section className="trust-strip" aria-label={translate("Customer services")}>
        <div className="container trust-strip-inner">
          <span>{translate("Genuine brands")}</span>
          <span>{translate("Island-wide delivery")}</span>
          <span>{translate("Technician support")}</span>
          <span>{translate("Flexible installment plans")}</span>
        </div>
      </section>

      <section className="section home-section homepage-fit-section">
        <div className="container">
          <div className="section-intro homepage-section-intro">
          <div>
            <p className="eyebrow">{translate("Find your fit")}</p>
            <h2>{translate("What are you making?")}</h2>
            <p className="dashboard-description">
              {translate("Start with the work you do. We'll help you find equipment that earns its place on the floor.")}
            </p>
          </div>
        </div>
          
          <div className="fit-grid">
          {applications.map((application) => (
            <Link
              key={application.tag}
              href={`/products?category=${application.tag}`}
              className="fit-card"
            >
              <span className="fit-media">
                <ManagedImage
                  src={application.image}
                  alt=""
                  fill
                  sizes="(max-width: 760px) 50vw, 25vw"
                  className="fit-image"
                />
              </span>
              <span className="fit-body">
                <h3>{translate(application.title)}</h3>
                <p>{translate(application.copy)}</p>
              </span>
            </Link>
          ))}
        </div>

        </div>
      </section>

      <WhatDoYouSew />

      <section className="section home-section home-dashboard-section">
        <div className="container">
          <div className="section-intro homepage-section-intro">
            <div>
              <p className="eyebrow">{translate("Your workshop, simplified")}</p>
              <h2>{translate("Ready for the next run?")}</h2>
            </div>
            <p className="dashboard-description">
              {translate("Everything you need to keep your production moving, all in one place.")}
            </p>
          </div>

          <div className="fit-grid">
            {[
              {
                title: "Get Quotation",
                copy: "Request custom pricing for bulk or workshop orders.",
                href: "/quotations",
                image: "/images/dashboard-cards/get-quotation.png",
              },
              {
                title: "Services & Repair",
                copy: "Expert maintenance and genuine spare parts support.",
                href: "/services-repair",
                image: "/images/dashboard-cards/services-repair.png",
              },
              {
                title: "Installment Plans",
                copy: "Flexible monthly payment options for your business.",
                href: "/installments",
                image: "/images/dashboard-cards/installment-plans.png",
              },
              {
                title: "Track Your Order",
                copy: "Real-time delivery updates from warehouse to floor.",
                href: "/track-order",
                image: "/images/dashboard-cards/track-order.png",
              },
            ].map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className="fit-card"
              >
                <span className="fit-media">
                  <ManagedImage
                    src={card.image}
                    alt={card.title}
                    fill
                    sizes="(max-width: 760px) 50vw, 25vw"
                    className="fit-image"
                  />
                </span>
                <span className="fit-body">
                  <h3>{translate(card.title)}</h3>
                  <p>{translate(card.copy)}</p>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {collections.length ? (
      <section className="section home-section homepage-category-section">
        <div className="container">
          <div className="section-intro homepage-section-intro">
          <div>
            <p className="eyebrow">{translate("The right tools, together")}</p>
            <h2>{translate("Build your line")}</h2>
            <p>
              {translate("From first stitch to final press, explore the equipment families that make a complete workshop.")}
            </p>
          </div>
        </div>
          <div className="category-tile-grid">
            {collections.map((category) => {
              return (
                <CategoryTile
                  key={category.slug}
                  category={category}
                  productCount={collectionCounts.get(category.slug) ?? 0}
                />
              );
            })}
          </div>
        </div>
      </section>
      ) : null}

      {catalogError ? (
        <div className="container homepage-catalog-error">
          <p className="form-error-text" role="alert">
            {translate("Live catalogue data is unavailable:")} {catalogError}
          </p>
        </div>
      ) : null}

      {brandLogos.length ? (
        <section className="section home-section brand-section">
          <div className="container">
            <div className="section-intro homepage-section-intro">
              <div>
                <p className="eyebrow">{translate("Brands we stand behind")}</p>
                <h2>{translate("Made to work hard")}</h2>
              </div>
            </div>
            <div className="brand-marquee" aria-label={translate("Our brands")}>
              <div className="brand-marquee-track">
                <div className="brand-marquee-group">
                  {brandLogos.map((brand) => (
                    <Link
                      className="brand-wordmark"
                      href={`/products?brand=${encodeURIComponent(brand.entity_id || brand.alt_text || "")}`}
                      key={brand.image_id}
                    >
                      <ManagedImage
                        src={brand.public_url || FALLBACK_IMAGE_URL}
                        alt={brand.alt_text || brand.entity_id || translate("Brand")}
                        width={190}
                        height={72}
                      />
                    </Link>
                  ))}
                </div>
                <div className="brand-marquee-group" aria-hidden="true">
                  {brandLogos.map((brand) => (
                    <div className="brand-wordmark" key={`duplicate-${brand.image_id}`}>
                      <ManagedImage
                        src={brand.public_url || FALLBACK_IMAGE_URL}
                        alt=""
                        width={190}
                        height={72}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
