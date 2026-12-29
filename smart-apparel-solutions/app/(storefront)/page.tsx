"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import HeroSlideshow from "@/components/storefront/home/HeroSlideshow";
import BannerSlideshow from "@/components/storefront/home/BannerSlideshow";
import WhatDoYouSew from "@/components/storefront/home/WhatDoYouSew";
import { Shirt, Scissors, Sparkles, Flower2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  CreditCard,
  Flower2,
  PackageOpen,
  Scissors,
  Shirt,
  Truck,
  Wrench,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fetchCategories, fetchProducts } from "@/lib/api/catalog";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import { fetchPromotions, listImages, type ManagedPromotion } from "@/services/imageService";
import type { Category, Product } from "@/types";
import type { ImageRecord } from "@/types/images";
import ManagedImage from "@/components/ui/ManagedImage";

const applications = [
  {
import BannerSlideshow from "@/components/storefront/home/BannerSlideshow";
import CategoryTile from "@/components/storefront/home/CategoryTile";
import FlashDealCard from "@/components/storefront/home/FlashDealCard";
import FindFitCard from "@/components/storefront/home/FindFitCard";
import ProductCarousel from "@/components/storefront/home/ProductCarousel";
import PromoBanner from "@/components/storefront/home/PromoBanner";
import SectionHeader from "@/components/storefront/home/SectionHeader";
import ShortcutTile from "@/components/storefront/home/ShortcutTile";
import WhatDoYouSew from "@/components/storefront/home/WhatDoYouSew";

type FeaturedCampaign = {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
};

const categoryDefinitions = [
  { title: "Sewing Machines", terms: ["sewing-machines", "sewing-machine", "sewing"] },
  { title: "Cutting", terms: ["cutting", "cutters"] },
  { title: "Ironing & Finishing", terms: ["ironing-finishing", "ironing", "finishing", "pressing"] },
  { title: "Spare Parts", terms: ["spare-parts", "spares", "parts"] },
  { title: "Accessories", terms: ["accessories", "accessory"] },
];

const fitCards = [
  {
    imageId: "find-fit-cutting",
    number: "01",
    title: "Cutting & Preparation",
    detail: "Tools that keep every cut accurate and efficient.",
    icon: Scissors,
  },
  {
    imageId: "find-fit-sewing",
    number: "02",
    title: "Sewing & Construction",
    detail: "Single needle, overlock and interlock systems.",
    icon: Shirt,
  },
  {
    imageId: "find-fit-embroidery",
    number: "03",
    title: "Embroidery & Detail",
    detail: "Bring precision and personality to every piece.",
    icon: Flower2,
  },
  {
    imageId: "find-fit-finishing",
    number: "04",
    title: "Finishing & Pressing",
    detail: "A polished finish for every production line.",
    icon: Wrench,
  },
];

const quickLinks = [
  { title: "Browse Equipment", href: "/products", icon: Boxes },
  { title: "New Arrivals", href: "/products?sort=newest", icon: PackageOpen },
  { title: "Services & Repair", href: "/services-repair", icon: Wrench },
  { title: "Installment Plans", href: "/installments", icon: CreditCard },
  { title: "Track Your Order", href: "/track-order", icon: Truck },
];

const toCategorySlug = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function isDiscounted(product: Product) {
  return (product.comparePrice ?? product.price) > product.price;
}

function matchesTerms(product: Product, terms: string[]) {
  const productCategory = toCategorySlug(product.category);
  return terms.some((term) => productCategory === term || productCategory.includes(term));
}

function productTerms(product: Product) {
  return [...product.tags, ...product.badges].join(" ").toLowerCase();
}

export default function HomePage() {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [promotions, setPromotions] = useState<ManagedPromotion[]>([]);
  const [homepageImages, setHomepageImages] = useState<ImageRecord[]>([]);
  const [promotionalImages, setPromotionalImages] = useState<ImageRecord[]>([]);
  const [brandImages, setBrandImages] = useState<ImageRecord[]>([]);
  const [featuredCampaign, setFeaturedCampaign] = useState<FeaturedCampaign | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const { translate } = useLanguage();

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
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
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
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchPromotions()
      .then((items) => { if (active) setPromotions(items); })
      .catch((error: unknown) => {
        if (active) console.error(error instanceof Error ? error.message : "Unable to load promotions.");
      });
    listImages({ category: "homepage", perPage: 100 })
      .then((items) => { if (active) setHomepageImages(items); })
      .catch((error: unknown) => {
        if (active) console.error(error instanceof Error ? error.message : "Unable to load homepage images.");
      });
    listImages({ category: "promotional", perPage: 100 })
      .then((items) => { if (active) setPromotionalImages(items); })
      .catch((error: unknown) => {
        if (active) console.error(error instanceof Error ? error.message : "Unable to load promotional image details.");
      });
    listImages({ category: "brand", perPage: 100 })
      .then((items) => { if (active) setBrandImages(items); })
      .catch((error: unknown) => {
        if (active) console.error(error instanceof Error ? error.message : "Unable to load brand images.");
      });
    return () => { active = false; };
  }, []);

  const discountedProducts = useMemo(
    () => liveProducts.filter(isDiscounted).sort((a, b) => {
      const discountA = (a.comparePrice ?? a.price) - a.price;
      const discountB = (b.comparePrice ?? b.price) - b.price;
      return discountB - discountA;
    }),
    [liveProducts],
  );
  const onlineExclusiveProducts = liveProducts.filter((product) =>
    /online[-_\s]?exclusive/.test(productTerms(product)),
  );
  const topSellingProducts = liveProducts.filter((product) =>
    /(top[-_\s]?sell|best[-_\s]?sell|bestseller)/.test(productTerms(product)),
  );
  const featuredDeals = featuredProducts.filter(isDiscounted).slice(0, 4);
  const hasLiveCampaignEnd = Boolean(
    featuredCampaign?.is_published &&
    featuredCampaign.promo_end_at &&
    !Number.isNaN(Date.parse(featuredCampaign.promo_end_at)),
  );

  const categoryRows = categoryDefinitions.map((definition) => {
    const category = liveCategories.find((item) =>
      definition.terms.some((term) =>
        [toCategorySlug(item.name), toCategorySlug(item.slug)].some((slug) => slug.includes(term)),
      ),
    );
    const products = liveProducts.filter((product) => matchesTerms(product, definition.terms));
    return { title: category?.name || definition.title, category, products, terms: definition.terms };
  }).filter((row) => row.category && row.products.length > 0);

  const remainingCategoryRows = liveCategories
    .filter((category) => !categoryRows.some((row) => row.category?.slug === category.slug))
    .map((category) => ({
      title: category.name,
      category,
      products: liveProducts.filter((product) => {
        const categorySlugs = new Set([toCategorySlug(category.name), toCategorySlug(category.slug)]);
        return categorySlugs.has(toCategorySlug(product.category));
      }),
      terms: [toCategorySlug(category.slug)],
    }))
    .filter((row) => row.products.length > 0);
  const visibleCategoryRows = [...categoryRows, ...remainingCategoryRows].slice(0, 5);
  const categoryTiles = liveCategories
    .map((category) => ({
      category,
      productCount: liveProducts.filter((product) =>
        toCategorySlug(product.category) === toCategorySlug(category.name) ||
        toCategorySlug(product.category) === toCategorySlug(category.slug),
      ).length,
    }))
    .filter((item) => item.productCount > 0)
    .slice(0, 6);

  const facebookFlyers = homepageImages
    .filter((image) => image.entity_type === "homepage" && image.entity_id === "facebook-flyer" && image.public_url)
    .sort((a, b) => a.display_order - b.display_order);
  const flyerPromotions: ManagedPromotion[] = facebookFlyers.map((image) => ({
    id: image.image_id,
    name: image.caption || image.alt_text || "Smart Apparel Solutions promotion",
    desktop: image.public_url || null,
    mobile: image.public_url || null,
    alt: image.alt_text || "Smart Apparel Solutions promotion",
    href: image.link_url || "",
    category: "promotional",
    display_order: image.display_order,
  }));
  const promotionalBanners = [
    ...promotions.filter((promotion) => promotion.category === "promotional"),
    ...flyerPromotions,
  ].sort((a, b) => a.display_order - b.display_order);
  const splitPromotions = promotionalBanners.slice(1, 3);
  const tallPromotions = promotionalBanners.slice(3, 7);
  const getPromotionImageDimensions = (promotion: ManagedPromotion) => {
    const source = promotion.desktop || promotion.mobile;
    const image = [...promotionalImages, ...homepageImages].find((item) => item.public_url === source);
    return image?.width && image.height ? { width: image.width, height: image.height } : undefined;
  };
  const categoryTilesForDisplay = categoryTiles;
  const heroes = promotions.filter((promotion) => promotion.category === "hero_banner");
  return (
    <>
    <BannerSlideshow promotions={promotions} />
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

      <BannerSlideshow promotions={heroes} />

      {hasLiveCampaignEnd && featuredDeals.length ? (
        <section className="flash-deals-section" aria-label="Featured discounts">
          <div className="container">
            <SectionHeader eyebrow="Live campaign" title={featuredCampaign?.title || "Featured deals"} />
            <div className="flash-deals-grid">
              {featuredDeals.map((product) => (
                <FlashDealCard key={product.id} product={product} endsAt={featuredCampaign!.promo_end_at!} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {featuredProducts.length ? (
        <ProductCarousel
          title="Promotional picks"
          eyebrow="Featured products"
          products={featuredProducts}
          href="/products"
          promotionEndsAt={hasLiveCampaignEnd ? featuredCampaign?.promo_end_at ?? undefined : undefined}
        />
      ) : null}
      {discountedProducts.length ? (
        <ProductCarousel
          title="Deals"
          eyebrow="Real catalogue savings"
          products={discountedProducts}
          href="/products?discounted=true"
        />
      ) : null}
      {onlineExclusiveProducts.length ? (
        <ProductCarousel
          title="Online Exclusive"
          products={onlineExclusiveProducts}
          href="/products?tag=online-exclusive"
        />
      ) : null}
      {topSellingProducts.length ? (
        <ProductCarousel title="Top Selling" products={topSellingProducts} href="/products?tag=top-selling" />
      ) : null}

      <section className="trust-strip" aria-label="Customer services">
        <div className="container trust-strip-inner">
          <span>Genuine brands</span>
          <span>Island-wide delivery</span>
          <span>Technician support</span>
          <span>KOKO 3x installments</span>
        </div>
      </section>

      <section className="find-fit-section">
        <div className="container">
          <div className="find-fit-heading">
            <SectionHeader eyebrow="Find your fit" title="What are you making?" />
            <p>Start with the work you do. We&apos;ll help you find equipment that earns its place on the floor.</p>
          </div>
          <div className="find-fit-grid">
            {fitCards.map(({ imageId, ...card }) => {
              const image = homepageImages.find(
                (item) => item.entity_type === "homepage" && item.entity_id === imageId,
              )?.public_url;
              return <FindFitCard key={card.number} {...card} image={image || undefined} />;
            })}
          </div>
        </div>
      </section>

      <WhatDoYouSew />

      <section className="storefront-shortcuts-section">
        <div className="container">
          <div className="quick-links-heading">
            <SectionHeader eyebrow="Your workshop, simplified" title="Ready for the next run?" />
            <p>Everything you need to keep your production moving, all in one place.</p>
          </div>

          <div className="dashboard-grid">
            <Link
              href="/products"
              className="dashboard-card dashboard-card-primary"
              style={{
                backgroundImage: "url('/images/dashboard-cards/browse-equipment.png')",
              }}
            >
              <span className="dashboard-card-content">
                <h3>{translate("Browse Equipment")}</h3>
              </span>
              <span className="dashboard-card-arrow" aria-hidden="true">›</span>
            </Link>

            <Link
              href="/services-repair"
              className="dashboard-card"
              style={{
                backgroundImage: "url('/images/dashboard-cards/services-repair.png')",
              }}
            >
              <span className="dashboard-card-content">
                <h3>{translate("Services & Repair")}</h3>
              </span>
              <span className="dashboard-card-arrow" aria-hidden="true">›</span>
            </Link>

            <Link
              href="/installments"
              className="dashboard-card"
              style={{
                backgroundImage: "url('/images/dashboard-cards/installment-plans.png')",
              }}
            >
              <span className="dashboard-card-content">
                <h3>{translate("Installment Plans")}</h3>
              </span>
              <span className="dashboard-card-arrow" aria-hidden="true">›</span>
            </Link>

            <Link
              href="/track-order"
              className="dashboard-card"
              style={{
                backgroundImage: "url('/images/dashboard-cards/track-order.png')",
              }}
            >
              <span className="dashboard-card-content">
                <h3>{translate("Track Your Order")}</h3>
              </span>
              <span className="dashboard-card-arrow" aria-hidden="true">›</span>
            </Link>
          <div className="shortcut-grid">
            {quickLinks.map((quickLink, index) => (
              <ShortcutTile
                key={quickLink.title}
                {...quickLink}
                title={translate(quickLink.title)}
                tone={index + 1}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="section home-section">
        <div className="container">
          <div className="section-intro build-line-intro">
            <div>
              <p className="eyebrow">
                {translate("The right tools, together")}
              </p>

              <h2>{translate("Build your line")}</h2>

              <p className="build-line-subtitle">
                {translate(
                  "From first stitch to final press, explore the equipment families that make a complete workshop."
                )}
              </p>
      {categoryTilesForDisplay.length ? (
        <section className="storefront-category-index">
          <div className="container">
            <SectionHeader eyebrow="The right tools, together" title="Build your line" href="/products" />
            <div className="category-tile-grid">
              {categoryTilesForDisplay.map(({ category, productCount }) => (
                <CategoryTile key={category.slug} category={category} productCount={productCount} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {visibleCategoryRows.map((row, index) => (
        <div key={`${row.title}-${index}`}>
          <ProductCarousel
            title={row.title}
            eyebrow="Shop the collection"
            products={row.products}
            href={`/products?category=${encodeURIComponent(row.category?.slug || row.terms[0])}`}
            loading={catalogLoading}
          />
          {index === 1 && splitPromotions.length === 2 ? (
            <section className="storefront-promo-row storefront-promo-row-split container" aria-label="More promotions">
              {splitPromotions.map((promotion) => (
                <PromoBanner
                  key={promotion.id}
                  promotion={promotion}
                  variant="split"
                  imageDimensions={getPromotionImageDimensions(promotion)}
                />
              ))}
            </section>
          ) : null}
          {index === 3 && tallPromotions.length === 4 ? (
            <section className="storefront-promo-row storefront-promo-row-tall container" aria-label="Featured promotions">
              {tallPromotions.map((promotion) => (
                <PromoBanner
                  key={promotion.id}
                  promotion={promotion}
                  variant="portrait"
                  imageDimensions={getPromotionImageDimensions(promotion)}
                />
              ))}
            </section>
          ) : null}
        </div>
      ))}

      {catalogLoading && !visibleCategoryRows.length ? (
        <div className="container storefront-category-loading" aria-hidden="true">
          <ProductCarousel title="Sewing Machines" products={[]} loading />
          <ProductCarousel title="Cutting" products={[]} loading />
        </div>
      ) : null}
      {catalogError ? (
        <div className="container"><p className="form-error-text" role="alert">{translate("Live catalogue data is unavailable:")} {catalogError}</p></div>
      ) : null}

      <section className="installment-callout">
        <div className="container installment-callout-inner">
          <div>
            <p className="eyebrow">More than a machine</p>
            <h2>Keep production moving.</h2>
            <p>Need a recommendation, installation, or a part that keeps a familiar machine running? Our team knows the work behind the work.</p>
          </div>
          <div className="installment-callout-actions">
            <Link href="/services-repair" className="btn btn-primary">Service &amp; repair</Link>
            <Link href="/quotations" className="btn btn-light">Get a quotation</Link>
          </div>
        </div>
      </section>

      {brandImages.length ? (
        <section className="storefront-brands-section">
          <div className="container">
            <SectionHeader eyebrow="Brands we stand behind" title="Made to work hard" />
            <div className="brand-grid" aria-label="Our brands">
              {brandImages.map((brand) => (
                <Link
                  className="brand-wordmark"
                  href={`/products?brand=${encodeURIComponent(brand.entity_id || brand.alt_text || "")}`}
                  key={brand.image_id}
                >
                  <ManagedImage
                    src={brand.public_url || FALLBACK_IMAGE_URL}
                    alt={brand.alt_text || brand.entity_id || "Brand"}
                    width={190}
                    height={72}
                  />
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

    </>
  );
}
