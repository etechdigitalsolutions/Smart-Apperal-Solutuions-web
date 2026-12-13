"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import config from "@/config";
import { fetchProducts } from "@/lib/api/catalog";
import { formatCurrency } from "@/lib/utils/helpers";
import type { Product } from "@/types";

export default function InstallmentsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => { if (active) setProducts(items); })
      .catch(() => { if (active) setHasError(true); })
      .finally(() => { if (active) setIsLoading(false); });

    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setIsLoading(true);
    setHasError(false);
    setAttempt((n) => n + 1);
  }

  // Only show machines with a price, so we never show "3 payments of 0".
  const examples = products.filter((product) => product.price > 0).slice(0, 6);

  return (
    <main className="page-shell">
      <div className="container">
        <div className="page-heading">
          <p className="eyebrow">Flexible payments</p>
          <h1>Spread your machine investment with Koko</h1>
          <p>
            Selected equipment can be paid in three installments. We will
            confirm eligibility and the exact schedule before your order is
            processed.
          </p>
        </div>

        <div className="installment-grid">
          <div className="page-card"><strong>3 equal installments</strong><p>Plan your production upgrade with three smaller payments.</p></div>
          <div className="page-card"><strong>No complicated quoting</strong><p>Add equipment to your quotation cart and ask our team to confirm the Koko option.</p></div>
          <div className="page-card"><strong>Local support</strong><p>Our Colombo team can help with product selection, delivery and after-sales questions.</p></div>
        </div>

        <section className="page-card installment-section" aria-labelledby="installment-examples">
          <div className="installment-section-heading">
            <div>
              <h2 id="installment-examples">Available on 3x Installments</h2>
              <p>We confirm Koko availability for your machine before you pay.</p>
            </div>
            <Link href="/products" className="link-arrow">
              Browse all products →
            </Link>
          </div>

          {isLoading ? (
            <>
              <p className="installment-state" role="status">Loading products...</p>
              <div className="installment-products-grid" aria-hidden="true">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="skeleton installment-skeleton" />
                ))}
              </div>
            </>
          ) : hasError ? (
            <div className="installment-empty" role="alert">
              <h3>We couldn&apos;t load the products</h3>
              <p>Check your connection and try again.</p>
              <div className="installment-empty-actions">
                <button type="button" className="btn btn-primary" onClick={retry}>
                  Try again
                </button>
                <Link href="/products" className="btn btn-outline">Browse all products</Link>
              </div>
            </div>
          ) : examples.length === 0 ? (
            <div className="installment-empty">
              <h3>No examples to show yet</h3>
              <p>Ask our team which machines are available in three installments.</p>
              <div className="installment-empty-actions">
                <a href={config.whatsappUrl} className="btn btn-primary">Ask us on WhatsApp</a>
                <Link href="/products" className="btn btn-outline">Browse all products</Link>
              </div>
            </div>
          ) : (
            <ul className="installment-products-grid">
              {examples.map((product) => (
                <li className="installment-product-card" key={product.id}>
                  <Link
                    href={`/products/${product.slug}`}
                    className="installment-product-image"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {product.images?.[0] ? (
                      <Image
                        src={product.images[0]}
                        alt={product.name}
                        fill
                        sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw"
                      />
                    ) : (
                      <span>No image available</span>
                    )}
                  </Link>

                  <div className="installment-product-info">
                    <h3>
                      <Link href={`/products/${product.slug}`}>{product.name}</Link>
                    </h3>
                    <div className="installment-monthly">
                      <span>3 payments of</span>
                      <strong>{formatCurrency(product.price / 3)}</strong>
                    </div>
                    <p className="installment-product-price">
                      Full price: {formatCurrency(product.price)}
                    </p>
                    <Link
                      href={`/products/${product.slug}`}
                      className="btn btn-outline"
                      aria-label={`View ${product.name}`}
                    >
                      View product
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p>
          Questions? Call <a className="link-arrow" href={`tel:${config.phone.replace(/\s/g, "")}`}>{config.phone}</a> or{" "}
          <a className="link-arrow whatsapp-text-link" href={config.whatsappUrl}>
            <Image src="/images/social/whatsapp.png" alt="" width={16} height={16} /> message us on WhatsApp
          </a>.
        </p>
      </div>
    </main>
  );
}