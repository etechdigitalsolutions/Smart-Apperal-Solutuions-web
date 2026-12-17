
"use client";

import Image from "next/image";
import Link from "next/link";
import config from "@/config";
import { useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";

const values = [
  {
    number: "01",
    title: "We understand the workflow",
    description:
      "Our recommendations start with the material, operation and output you need, not a generic product list.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 19V5m0 14h16M7 15l4-4 3 2 5-6" />
        <path d="M15 7h4v4" />
      </svg>
    ),
  },
  {
    number: "02",
    title: "We stay close after delivery",
    description:
      "From setup to genuine parts and repair guidance, our team is here when production needs attention.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2h-2v-6h4" />
        <path d="M4 13v6h4v-6H4Zm6 8h4" />
      </svg>
    ),
  },
  {
    number: "03",
    title: "We make local buying easier",
    description:
      "Island-wide delivery, Koko installment options and direct WhatsApp support keep your next upgrade moving.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z" />
        <circle cx="7.5" cy="18" r="1.8" />
        <circle cx="17.5" cy="18" r="1.8" />
      </svg>
    ),
  },
];

const stats = [
  { value: "15+", label: "Years of experience" },
  { value: "1K+", label: "Happy customers" },
  { value: "10+", label: "Experienced team" },
];

export default function AboutPage() {
  const { translate } = useLanguage();

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(
      "[data-about-reveal]",
    );

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  return (
    <main className="page-shell about-page">
      <div className="container">
        {/* Hero */}
        <section className="about-hero" data-about-reveal>
          <div className="about-hero-copy">
            <p className="eyebrow">
              {translate("About Smart Apparel Solutions")}
            </p>

            <h1>
              {translate("Empowering Apparel Innovation Since 2011")}
            </h1>

            <p className="about-hero-lede">
              {translate(
                "Smart Apparel Solutions (Pvt) Ltd is a leading provider of industrial sewing machinery, tools and accessories, dedicated to empowering Sri Lanka's apparel, footwear and bag manufacturing industries.",
              )}
            </p>

            <p className="about-hero-support">
              {translate(
                "What began in 2011 as an embroidery solutions provider has evolved into a comprehensive partner for manufacturers of all scales.",
              )}
            </p>

            <Link
              href="/contact"
              className="btn btn-primary about-hero-cta"
            >
              {translate("Talk to our team")}
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="about-hero-image">
            <Image
              src="/images/about-smart-apparel.jpg"
              alt="Smart Apparel Solutions company sign"
              fill
              priority
              sizes="(max-width: 800px) 100vw, 50vw"
            />
            <span className="about-image-caption">
              Smart Apparel Solutions · Sri Lanka
            </span>
          </div>
        </section>

        {/* Company story */}
        <section className="about-story" data-about-reveal>
          <div className="about-section-heading">
            <p className="eyebrow">{translate("Our journey")}</p>
            <h2>
              {translate("More than machinery. A partner in progress.")}
            </h2>
          </div>

          <div className="about-story-copy">
            <p>
              {translate(
                "Today, we proudly serve as an authorized dealer of ZOJE and JACK through our partnership with Singer Sri Lanka and DAMRO Company, while also bringing the WORLDEN brand to Sri Lanka through our collaboration with Zhejiang Worlden Machinery Co., Ltd., China. Our journey reflects our commitment to staying at the forefront of apparel manufacturing technology.",
              )}
            </p>

            <p>
              {translate(
                "At Smart Apparel Solutions, we don't just sell machines—we build futures. We believe every entrepreneur, from ambitious startups to established manufacturers, deserves access to world-class equipment, expert guidance and unwavering support.",
              )}
            </p>
          </div>
        </section>

        {/* Mission and vision */}
        <section className="about-purpose-grid" data-about-reveal>
          <article className="about-purpose-card">
            <span className="about-purpose-label">
              {translate("01 / Our mission")}
            </span>

            <h2>
              {translate("Helping businesses move forward")}
            </h2>

            <p>
              {translate(
                "To equip apparel entrepreneurs, SMEs and large-scale manufacturers with high-quality machinery, expert guidance and innovative solutions that drive efficiency, productivity and business growth.",
              )}
            </p>
          </article>

          <article className="about-purpose-card about-purpose-card-dark">
            <span className="about-purpose-label">
              {translate("02 / Our vision")}
            </span>

            <h2>
              {translate("Setting the standard for trust")}
            </h2>

            <p>
              {translate(
                "To be the most trusted and customer-centric industrial sewing machinery provider in Sri Lanka, fostering innovation and excellence in apparel manufacturing.",
              )}
            </p>
          </article>
        </section>

        {/* Values */}
        <section className="about-values-section">
          <div className="about-section-heading" data-about-reveal>
            <p className="eyebrow">{translate("Why choose us")}</p>

            <h2>
              {translate("Built around the people behind production.")}
            </h2>

            <p>
              {translate(
                "We combine practical industry knowledge with dependable products and support that continues beyond the sale.",
              )}
            </p>
          </div>

          <div className="about-grid">
            {values.map((value, index) => (
              <article
                className="about-value-card"
                key={value.number}
                data-about-reveal
                style={{ transitionDelay: `${index * 100}ms` }}
              >
                <div className="about-value-top">
                  <span className="service-number">{value.number}</span>
                  <span className="about-value-icon">{value.icon}</span>
                </div>

                <h3>{translate(value.title)}</h3>
                <p>{translate(value.description)}</p>
              </article>
            ))}
          </div>
        </section>

        {/* What we offer */}
        <section className="about-offer-section" data-about-reveal>
          <div>
            <p className="eyebrow">{translate("What we offer")}</p>

            <h2>
              {translate("Solutions for every stage of production.")}
            </h2>
          </div>

          <div className="about-offer-copy">
            <p>
              {translate(
                "We offer a wide range of industrial sewing machines, fabric cutting machines, garment fusing machines, sewing tools and sewing machine spare parts.",
              )}
            </p>

            <p>
              {translate(
                "Choose from brands such as WORLDEN, JACK, ZOJE, SINGER, INNOVEX and SILVERSTAR to suit different sewing needs.",
              )}
            </p>

            <p>
              {translate(
                "Located at 248 Pamunuwa Road, Maharagama, our experienced technicians provide professional sewing machine repair services to customers in Maharagama and surrounding areas. Our commitment to excellence is focused on supporting every sewing enthusiast and professional.",
              )}
            </p>
          </div>
        </section>

        {/* Stats */}
        <section className="about-stats" data-about-reveal>
          {stats.map((stat) => (
            <div className="about-stat" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{translate(stat.label)}</span>
            </div>
          ))}
        </section>

        {/* Contact */}
        <section className="about-contact" data-about-reveal>
          <div>
            <p className="eyebrow">{translate("Visit or call")}</p>

            <h2>
              {translate("Let's find the right solution for your business.")}
            </h2>

            <p className="about-contact-details">
              {config.address}
            </p>

            <p className="about-contact-details">
              {config.phone} · {config.email}
            </p>
          </div>

          <Link
            href="/contact"
            className="btn btn-primary about-contact-cta"
          >
            {translate("Talk to our team")}
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
    </main>
  );
}
