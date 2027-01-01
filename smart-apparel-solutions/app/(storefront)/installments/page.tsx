
"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import config from "@/config";
import {
  fetchInstallmentPlans,
  getLowestMonthlyOption,
} from "@/lib/api/installment-plans";
import { slugify } from "@/lib/catalog-product";
import ManagedImage from "@/components/ui/ManagedImage";
import { formatCurrency } from "@/lib/utils/helpers";
import type { PublicInstallmentProduct } from "@/types";
import { useLanguage } from "@/context/LanguageContext";

export default function InstallmentsPage() {
  const { language, translate } = useLanguage();

  const [products, setProducts] = useState<PublicInstallmentProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchInstallmentPlans()
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setIsLoading(true);
    setHasError(false);
    setAttempt((n) => n + 1);
  }

  const eligibleProducts = products.flatMap((product) => {
    const lowestMonthly = getLowestMonthlyOption(product);
    return lowestMonthly ? [{ product, lowestMonthly }] : [];
  });

  return (
    <main className="page-shell">
      <div className="container">
        <div className="page-heading">
          <p className="eyebrow">{translate("Flexible payments")}</p>
          <h1>{translate("Flexible installment plans for your equipment")}</h1>
          <p>
            {translate(
              "Choose an eligible product to compare available installment terms, down payments and monthly amounts."
            )}
          </p>
        </div>

        <div className="installment-grid">
          <div className="page-card">
            <strong>{translate("Plans for eligible products")}</strong>
            <p>
              {translate(
                "Installment availability and terms are based on the selected product."
              )}
            </p>
          </div>

          <div className="page-card">
            <strong>{translate("Choose a term that works for you")}</strong>
            <p>
              {translate(
                "Product details show the available months, any savings and the monthly amount."
              )}
            </p>
          </div>

          <div className="page-card">
            <strong>{translate("Local support")}</strong>
            <p>
              {translate(
                "Our Colombo team can help with product selection, delivery and after-sales questions."
              )}
            </p>
          </div>
        </div>

        {isLoading || hasError || eligibleProducts.length > 0 ? (
        <section
          className="page-card installment-section"
          aria-labelledby="installment-examples"
        >
          <div className="installment-section-heading">
            <div>
              <h2 id="installment-examples">
                {translate("Available installment plans")}
              </h2>
              <p>
                {translate(
                  "Plan terms are calculated from the current product pricing."
                )}
              </p>
            </div>

            <Link href="/products" className="link-arrow">
              {translate("Browse all products")} →
            </Link>
          </div>

          {isLoading ? (
            <>
              <p className="installment-state" role="status">
                {translate("Loading installment plans...")}
              </p>
              <div className="installment-products-grid" aria-hidden="true">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="skeleton installment-skeleton"
                  />
                ))}
              </div>
            </>
          ) : hasError ? (
            <div className="installment-empty" role="alert">
              <h3>{translate("We couldn't load the installment plans")}</h3>
              <p>{translate("Check your connection and try again.")}</p>
              <div className="installment-empty-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={retry}
                >
                  {translate("Try again")}
                </button>
                <Link href="/products" className="btn btn-outline">
                  {translate("Browse all products")}
                </Link>
              </div>
            </div>
          ) : (
            <ul className="installment-products-grid">
              {eligibleProducts.map(({ product, lowestMonthly }) => {
                const productHref = `/products/${slugify(product.name)}`;
                return (
                <li className="installment-product-card" key={product.item_id}>
                  <Link
                    href={productHref}
                    className="installment-product-image"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {product.image_url ? (
                      <ManagedImage
                        src={product.image_url}
                        alt={product.name}
                        fill
                        sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw"
                      />
                    ) : (
                      <ManagedImage
                        src="/images/logo/smart-apperal-logo.png"
                        alt={product.name}
                        fill
                        sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw"
                      />
                    )}
                  </Link>

                  <div className="installment-product-info">
                    <h3>
                      <Link href={productHref}>
                        {product.name}
                      </Link>
                    </h3>

                    <div className="installment-monthly">
                      <span>{translate("From")}</span>
                      <strong>
                        {formatCurrency(lowestMonthly.monthly_amount, "LKR", language)}
                        {" / "}{translate("month")}
                      </strong>
                    </div>

                    <p className="installment-product-price">
                      {translate("Full price")}:{" "}
                      {formatCurrency(product.retail_price, "LKR", language)}
                    </p>
                    <p className="installment-product-tenure">
                      {translate("Up to")} {product.max_months} {translate("months")}
                    </p>

                    <Link
                      href={productHref}
                      className="btn btn-outline"
                      aria-label={`${translate("View")} ${product.name}`}
                    >
                      {translate("View product")}
                    </Link>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </section>
        ) : null}

        <p>
          {translate("Questions? Call")}{" "}
          <a
            className="link-arrow"
            href={`tel:${config.phone.replace(/\s/g, "")}`}
          >
            {config.phone}
          </a>{" "}
          {translate("or")}{" "}
          <a
            className="link-arrow whatsapp-text-link"
            href={config.whatsappUrl}
          >
            <Image
              src="/images/social/whatsapp.png"
              alt=""
              width={16}
              height={16}
            />{" "}
            {translate("message us on WhatsApp")}
          </a>.
        </p>
      </div>
    </main>
  );
}
