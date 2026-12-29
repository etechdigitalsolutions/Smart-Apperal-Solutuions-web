"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import HeroSlideshow from "@/components/storefront/home/HeroSlideshow";
import BannerSlideshow from "@/components/storefront/home/BannerSlideshow";
import WhatDoYouSew from "@/components/storefront/home/WhatDoYouSew";
import { Flower2, PackageOpen, Scissors, Shirt, Sparkles } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/api/catalog";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import { fetchPromotions, listImages, type ManagedPromotion } from "@/services/imageService";
import type { Category, Product } from "@/types";
import type { ImageRecord } from "@/types/images";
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
    terms: ["cutting", "cutters"],
    icon: Scissors,
  },
  {
    title: "Sewing & Construction",
    copy: "Single needle, overlock and interlock systems.",
    tag: "sewing-machines",
    terms: ["sewing", "overlock", "interlock"],
    icon: Shirt,
  },
  {
    title: "Embroidery & Detail",
    copy: "Bring precision and personality to every piece.",
    tag: "embroidery",
    terms: ["embroidery"],
    icon: Flower2,
  },
  {
    title: "Finishing & Pressing",
    copy: "A polished finish for every production line.",
    tag: "ironing-finishing",
    terms: ["ironing", "pressing", "finishing"],
    icon: Sparkles,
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
    fetchPromotions()
      .then((items) => {
        if (active) setPromotions(items);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error(error instanceof Error ? error.message : "Unable to load promotions.");
        }
      });
    listImages({ category: "homepage", perPage: 100 })
      .then((items) => {
        if (active) setHomepageImages(items);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error(error instanceof Error ? error.message : "Unable to load homepage images.");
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

  const heroProducts = (featuredProducts.length ? featuredProducts : liveProducts)
    .filter((product) => product.images[0])
    .slice(0, 3);
  const heroSlides = heroProducts.map((product, index) => ({
    image: product.images[0],
    alt: product.name,
    eyebrow: index === 0 ? "Selected for your workshop" : "Available now",
    title: product.name,
  }));
  const collections = useMemo(
    () => liveCategories
      .filter((category) => liveProducts.some((product) => productMatchesCategory(product, category)))
      .slice(0, 5),
    [liveCategories, liveProducts],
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
  const campaignAvailable = currentTime !== null && Boolean(
    featuredCampaign?.is_published &&
    Number.isFinite(campaignEnd) &&
    campaignEnd > currentTime &&
    (!Number.isFinite(campaignStart) || campaignStart < campaignEnd),
  );
  const campaignActive = campaignAvailable &&
    currentTime !== null &&
    (!Number.isFinite(campaignStart) || campaignStart <= currentTime);
  const brandLogos = brandImages.slice(0, 8);

  return (
    <div className="homepage-reference">
      <BannerSlideshow promotions={promotions} />

      {campaignAvailable && (featuredProducts.length > 0 || featuredLoading) ? (
        <FeaturedDealsBanner campaign={featuredCampaign} />
      ) : null}

      {featuredProducts.length > 0 || featuredLoading ? (
        <ProductCarousel
          title="Promotional picks"
          eyebrow="Featured products"
          products={featuredProducts}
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
              {translate("Industrial sewing, cutting and finishing equipment selected for the people who keep Sri Lanka's apparel industry moving.")}
            </p>

            <div className="hero-actions">
              <Link href="/products" className="btn btn-primary">
                {translate("Explore equipment")} <span>↗</span>
              </Link>
              <Link href="/services-repair" className="text-link">
                {translate("Talk to a specialist")} <span>↗</span>
              </Link>
            </div>

            <p className="hero-proof">
              <span>01</span>
              {translate("Trusted machines for serious makers")}
            </p>
          </div>
          {heroSlides.length ? (
            <HeroSlideshow slides={heroSlides} />
          ) : (
            <div className="home-hero-image home-hero-placeholder" aria-label={translate("Workshop equipment")}>
              <PackageOpen size={58} strokeWidth={1.2} aria-hidden="true" />
              <span>{translate("Equipment for your workshop")}</span>
            </div>
          )}
        </div>
      </section>

      <section className="trust-strip" aria-label={translate("Customer services")}>
        <div className="container trust-strip-inner">
          <span>{translate("Genuine brands")}</span>
          <span>{translate("Island-wide delivery")}</span>
          <span>{translate("Technician support")}</span>
          <span>{translate("Koko 3× installments")}</span>
        </div>
      </section>

      <section className="section home-section homepage-fit-section">
        <div className="container">
          <div className="section-intro homepage-section-intro">
            <div>
              <p className="eyebrow">{translate("Find your fit")}</p>
              <h2>{translate("What are you making?")}</h2>
            </div>
            <p>{translate("Start with the work you do. We'll help you find equipment that earns its place on the floor.")}</p>
          </div>
          <div className="application-grid">
            {applications.map((application, index) => {
              const Icon = application.icon;
              const applicationTerms = application.terms.map(toCategorySlug);
              const matchingProduct = liveProducts.find((product) => {
                const searchable = toCategorySlug(
                  [product.category, product.name, ...product.tags].join(" "),
                );
                return applicationTerms.some((term) => searchable.includes(term));
              });
              const managedImage = homepageImages.find(
                (image) => image.entity_id === String(index + 1) || image.entity_id === application.tag,
              )?.public_url;
              const image = managedImage || matchingProduct?.images[0] || FALLBACK_IMAGE_URL;

              return (
                <Link
                  key={application.tag}
                  href={`/products?category=${application.tag}`}
                  className="application-card"
                >
                  <ManagedImage
                    src={image}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, 25vw"
                    className="application-image"
                  />

                  <span className="application-overlay" />

                  <span className="application-topline">
                    <span className="application-number">0{index + 1}</span>
                    <span className="application-icon">
                      <Icon size={21} strokeWidth={1.7} />
                    </span>
                  </span>

                  <span className="application-content">
                    <h3>{translate(application.title)}</h3>
                    <p>{translate(application.copy)}</p>
                  </span>

                  <span className="card-arrow">↗</span>
                </Link>
              );
            })}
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

          <div className="dashboard-grid">
            {[
              {
                title: "Browse Equipment",
                href: "/products",
                image: "/images/dashboard-cards/browse-equipment.png",
              },
              {
                title: "New Arrivals",
                href: "/products?sort=newest",
                icon: PackageOpen,
              },
              {
                title: "Services & Repair",
                href: "/services-repair",
                image: "/images/dashboard-cards/services-repair.png",
              },
              {
                title: "Installment Plans",
                href: "/installments",
                image: "/images/dashboard-cards/installment-plans.png",
              },
              {
                title: "Track Your Order",
                href: "/track-order",
                image: "/images/dashboard-cards/track-order.png",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className={`dashboard-card${card.icon ? " dashboard-card-new" : ""}`}
                  style={card.image ? { backgroundImage: `url('${card.image}')` } : undefined}
                >
                  <span className="dashboard-card-content">
                    <h3>{translate(card.title)}</h3>
                  </span>
                  {Icon ? (
                    <span className="dashboard-card-symbol" aria-hidden="true">
                      <Icon size={48} strokeWidth={1.3} />
                      <small>NEW</small>
                    </span>
                  ) : null}
                  <span className="dashboard-card-arrow" aria-hidden="true">›</span>
                </Link>
              );
            })}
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
            </div>
            <p>
              {translate("From first stitch to final press, explore the equipment families that make a complete workshop.")}
            </p>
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

      <section className="section service-callout">
        <div className="container service-callout-inner">
          <div>
            <p className="eyebrow">{translate("More than a machine")}</p>
            <h2>{translate("Keep production moving.")}</h2>
            <p>
              {translate("Need a recommendation, installation, or a part that keeps a familiar machine running? Our team knows the work behind the work.")}
            </p>
          </div>
          <div className="service-actions">
            <Link href="/services-repair" className="btn btn-primary">
              {translate("Service & repair")}
            </Link>
            <Link href="/quotations" className="btn btn-light">
              {translate("Get a quotation")}
            </Link>
          </div>
        </div>
      </section>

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
