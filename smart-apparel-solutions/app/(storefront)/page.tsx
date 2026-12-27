"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import HeroSlideshow from "@/components/storefront/home/HeroSlideshow";
import BannerSlideshow from "@/components/storefront/home/BannerSlideshow";
import WhatDoYouSew from "@/components/storefront/home/WhatDoYouSew";
import { Shirt, Scissors, Sparkles, Flower2 } from "lucide-react";
import {
PackageSearch,
  Wrench,
  CreditCard,
  PackageCheck,
  ArrowUpRight,
} from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/api/catalog";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";
import { fetchPromotions, listImages, type ManagedPromotion } from "@/services/imageService";
import type { Category, Product } from "@/types";
import type { ImageRecord } from "@/types/images";
import ManagedImage from "@/components/ui/ManagedImage";
import FeaturedDealsBanner from "@/components/storefront/home/FeaturedDealsBanner";
import FeaturedProductsCarousel from "@/components/storefront/home/FeaturedProductsCarousel";
import FacebookFlyersSlider from "@/components/storefront/home/FacebookFlyersSlider";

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
    icon: Scissors,
  },
  {
    title: "Sewing & Construction",
    copy: "Single needle, overlock and interlock systems.",
    tag: "sewing-machines",
    icon: Shirt,
  },
  {
    title: "Embroidery & Detail",
    copy: "Bring precision and personality to every piece.",
    tag: "embroidery",
    icon: Flower2,
  },
  {
    title: "Finishing & Pressing",
    copy: "A polished finish for every production line.",
    tag: "ironing-finishing",
    icon: Sparkles,
  },
];

const toCategorySlug = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function HomePage() {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [promotions, setPromotions] = useState<ManagedPromotion[]>([]);
  const [homepageImages, setHomepageImages] = useState<ImageRecord[]>([]);
  const [brandImages, setBrandImages] = useState<ImageRecord[]>([]);
  const [featuredCampaign, setFeaturedCampaign] = useState<FeaturedCampaign | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [catalogError, setCatalogError] = useState("");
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

  const heroSlides = liveProducts.slice(0, 3).map((product, index) => ({
    image: product.images[0] || "/images/logo/smart-apperal-logo.png",
    alt: product.name,
    eyebrow: index === 0 ? "Featured" : "Available now",
    title: product.name,
  }));
  const collections = liveCategories.slice(0, 5);
  const facebookFlyers = homepageImages
    .filter((image) => image.entity_type === "homepage" && image.entity_id === "facebook-flyer")
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <>
    <BannerSlideshow promotions={promotions} />
    <FeaturedDealsBanner campaign={featuredCampaign} />
    <FeaturedProductsCarousel products={featuredProducts} />
      <section className={`home-hero${facebookFlyers.length ? " has-facebook-flyers" : ""}`}>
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

            <div className="hero-proof">
              <span>01</span>
              <p>
                {translate("Trusted machines")}
                <br />
                {translate("for serious makers")}
              </p>
            </div>
          </div>
          {facebookFlyers.length ? (
            <FacebookFlyersSlider flyers={facebookFlyers} />
          ) : (
            <HeroSlideshow
              slides={heroSlides.length ? heroSlides : [{
                image: "/images/logo/smart-apperal-logo.png",
                alt: "Smart Apparel Solutions",
                eyebrow: "Equipment catalogue",
                title: "the right tools for your workshop.",
              }]}
            />
          )}
        </div>
      </section>

      <section className="trust-strip">
      <div className="container trust-strip-inner">
        <span>{translate("Genuine brands")}</span>
        <span>{translate("Island-wide delivery")}</span>
        <span>{translate("Technician support")}</span>
        <span>{translate("Koko 3× installments")}</span>
      </div>
    </section>

      <section className="section home-section">
        <div className="container">
          <div className="section-intro">
            <div>
              <p className="eyebrow">{translate("Find your fit")}</p>
              <h2>{translate("What are you making?")}</h2>
            </div>
            <p>{translate("Start with the work you do. We'll help you find equipment that earns its place on the floor.")}</p>
          </div>
          <div className="application-grid">
            {applications.map((application, index) => {
              const Icon = application.icon;

              return (
                <Link
                  key={application.tag}
                  href={`/products?category=${application.tag}`}
                  className="application-card"
                >
                  <ManagedImage
                    src={
                      homepageImages.find((image) => image.entity_id === String(index + 1))?.public_url ||
                      homepageImages.find((image) => image.entity_id === application.tag)?.public_url ||
                      liveProducts.find((product) => toCategorySlug(product.category) === application.tag)?.images[0] ||
                      FALLBACK_IMAGE_URL
                    }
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
      
      {/* Product customization - What do you sew? */}
      <WhatDoYouSew />

      <section className="section home-section home-dashboard-section">
        <div className="container">

          <div className="section-header">
            <div>
              <p className="eyebrow">{translate("Your workshop, simplified")}</p>
              <h2>{translate("Ready for the next run?")}</h2>
            </div>
            <p className="dashboard-description">
              {translate("Everything you need to keep your production moving, all in one place.")}
            </p>
          </div>

          <div className="dashboard-grid">

            <Link href="/products" className="dashboard-card dashboard-card-primary">
              <span className="dashboard-card-icon">
                <PackageSearch size={25} />
              </span>
              <span className="dashboard-card-content">
                <small>{translate("01 / EXPLORE")}</small>
                <h3>{translate("Browse Equipment")}</h3>
                <p>{translate("Find the right machines and equipment for your production needs.")}</p>
              </span>
              <span className="dashboard-card-arrow">
                <ArrowUpRight size={22} />
              </span>
            </Link>

            <Link href="/services-repair" className="dashboard-card">
              <span className="dashboard-card-icon">
                <Wrench size={25} />
              </span>
              <span className="dashboard-card-content">
                <small>{translate("02 / SUPPORT")}</small>
                <h3>{translate("Services & Repair")}</h3>
                <p>{translate("Get technical assistance, maintenance and repair support.")}</p>
              </span>
              <span className="dashboard-card-arrow">
                <ArrowUpRight size={22} />
              </span>
            </Link>

            <Link href="/installments" className="dashboard-card">
              <span className="dashboard-card-icon">
                <CreditCard size={25} />
              </span>
              <span className="dashboard-card-content">
                <small>{translate("03 / PAYMENT")}</small>
                <h3>{translate("Installment Plans")}</h3>
                <p>{translate("Explore flexible payment options for your equipment purchases.")}</p>
              </span>
              <span className="dashboard-card-arrow">
                <ArrowUpRight size={22} />
              </span>
            </Link>

            <Link href="/track-order" className="dashboard-card">
              <span className="dashboard-card-icon">
                <PackageCheck size={25} />
              </span>
              <span className="dashboard-card-content">
                <small>{translate("04 / DELIVERY")}</small>
                <h3>{translate("Track Your Order")}</h3>
                <p>{translate("Stay informed about the progress of your order.")}</p>
              </span>
              <span className="dashboard-card-arrow">
                <ArrowUpRight size={22} />
              </span>
            </Link>

          </div>
        </div>
      </section>

      <section className="section home-section">
        <div className="container">
          <div className="section-intro">
            <div>
              <p className="eyebrow">{translate("The right tools, together")}</p>
              <h2>{translate("Build your line")}</h2>
            </div>
            <p>
              {translate("From first stitch to final press, explore the equipment families that make a complete workshop.")}
            </p>
          </div>
          <div className="collection-grid">
            {collections.map((category) => {
              return <Link href={`/products?category=${category.slug}`} key={category.slug} className="collection-card"><ManagedImage src={category.image} alt={category.name} fill sizes="(max-width: 640px) 100vw, 20vw" /><span className="collection-overlay" />
              <div>
              <p>{category.description ? translate(category.description) : ""}</p>
              <h3>{translate(category.name)}</h3>
              <span className="text-link">
                {translate("View collection")} ↗
              </span>
            </div></Link>;
            })}
          </div>
          {catalogError ? (
            <p className="form-error-text" role="alert">
              {translate("Live catalogue data is unavailable:")} {catalogError}
            </p>
          ) : null}

          {!catalogError && collections.length === 0 ? (
            <p className="empty-state">
              {translate("No active product categories are available.")}
            </p>
          ) : null}
        </div>
      </section>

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

      <section className="section home-section brand-section">
        {brandImages.length ? <div className="container"><div className="section-header"><div><p className="eyebrow">{translate("Brands we stand behind")}</p>
<h2>{translate("Made to work hard")}</h2></div></div><div className="brand-grid">{brandImages.map((brand) => <div className="brand-wordmark" key={brand.image_id}><ManagedImage src={brand.public_url} alt={brand.alt_text || brand.entity_id || "Brand"} width={190} height={72} /></div>)}</div></div> : null}
      </section>
    </>
  );
}
