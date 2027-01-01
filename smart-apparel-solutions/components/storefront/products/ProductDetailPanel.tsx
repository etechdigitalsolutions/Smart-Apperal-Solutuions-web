"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { useWishlist } from "@/hooks/useWishlist";
import { useToast } from "@/context/ToastContext";
import { formatCurrency } from "@/lib/utils/helpers";
import { fetchInstallmentPlans } from "@/lib/api/installment-plans";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Product, PublicInstallmentProduct } from "@/types";

export default function ProductDetailPanel({ product }: { product: Product }) {
  const [selectedImage, setSelectedImage] = useState<{ productId: string; src: string } | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedTerm, setSelectedTerm] = useState<{
    productId: string;
    months: number;
  } | null>(null);
  const [planResult, setPlanResult] = useState<{
    productId: string;
    plan: PublicInstallmentProduct | null;
    error: string;
  } | null>(null);
  const { addItem } = useCart();
  const { showToast } = useToast();
  const { language, translate } = useLanguage();
  const { user } = useAuth();
  const { wishlist, toggle } = useWishlist();
  const router = useRouter();
  const isOutOfStock = product.stockStatus !== "in_stock" || product.stock <= 0;
  const isWishlisted = wishlist.includes(product.id);
  const activeImage = selectedImage?.productId === product.id
    ? selectedImage.src
    : product.images[0] || "/images/logo/smart-apperal-logo.png";
  const currentPlanResult =
    planResult?.productId === product.id ? planResult : null;
  const installmentPlan = currentPlanResult?.plan ?? null;
  const installmentTiers = installmentPlan
    ? [...installmentPlan.tiers].sort((first, second) => first.months - second.months)
    : [];
  const selectedTier =
    installmentTiers.find(
      (tier) =>
        selectedTerm?.productId === product.id &&
        tier.months === selectedTerm.months,
    ) ??
    installmentTiers[0] ??
    null;

  useEffect(() => {
    let active = true;
    fetchInstallmentPlans()
      .then((plans) => {
        if (!active) return;
        setPlanResult({
          productId: product.id,
          plan: plans.find((plan) => plan.item_id === product.id) ?? null,
          error: "",
        });
      })
      .catch(() => {
        if (active) {
          setPlanResult({
            productId: product.id,
            plan: null,
            error: "Installment options are temporarily unavailable.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [product.id]);

  return (
    <main className="page-shell">
      <div className="container">
        <div className="breadcrumbs">
          <Link href="/products">{translate("Products")}</Link>
          <span>/</span>
          <span>{product.name}</span>
        </div>
        <div className="product-detail-shell">
          <section className="gallery-panel">
            <div className="gallery-main"><ManagedImage src={activeImage} alt={product.name} fill sizes="(max-width: 980px) 100vw, 60vw" /></div>
            <div className="gallery-thumbs">{product.images.map((image) => <button key={image} type="button" className={`gallery-thumb ${activeImage === image ? "gallery-thumb-active" : ""}`} onClick={() => setSelectedImage({ productId: product.id, src: image })}><ManagedImage src={image} alt="" width={180} height={120} /></button>)}</div>
          </section>
          <aside className="buy-box">
            <p className="eyebrow">{product.brand} · {product.modelCode}</p>
            <h1>{product.name}</h1>
            <p className="detail-description">{product.description}</p>
            
            <div className="detail-price">
              <strong>{formatCurrency(product.price, "LKR", language)}</strong>

              {product.comparePrice != null &&
                product.comparePrice > product.price && (
                  <span className="strike">
                    {formatCurrency(product.comparePrice, "LKR", language)}
                  </span>
                )}

              
              <button
                type="button"
                className={`detail-wishlist ${isWishlisted ? "is-wishlisted" : ""}`}
                title={translate(isWishlisted ? "Remove from wishlist" : "Add to wishlist")}
                aria-label={translate(isWishlisted ? "Remove from wishlist" : "Add to wishlist")}
                onClick={async () => {
                  if (!user) {
                    sessionStorage.setItem("pending-wishlist-product", product.id);
                    router.push("/login?returnTo=%2Faccount");
                    return;
                  }

                  const updated = await toggle(product.id);
                  if (!updated) {
                    showToast(
                      translate("Unable to update wishlist. Please try again."),
                      "error",
                    );
                    return;
                  }

                  showToast(
                    translate(
                      isWishlisted
                        ? "Item removed from wishlist"
                        : "Item added to your wishlist"
                    ),
                    "success"
                  );
                }}
              >
                <Heart
                  size={19}
                  fill={isWishlisted ? "currentColor" : "none"}
                />
              </button>

            </div>

            
            {currentPlanResult?.error ? (
              <p className="installment-state" role="alert">
                {translate(currentPlanResult.error)}
              </p>
            ) : installmentTiers.length > 0 && installmentPlan ? (
              <section className="product-plan-options" aria-labelledby="product-plan-heading">
                <h2 id="product-plan-heading">{translate("Installment plans")}</h2>
                <div className="product-plan-terms" role="group" aria-label={translate("Choose an installment term")}>
                  {installmentTiers.map((tier) => (
                    <button
                      key={tier.months}
                      type="button"
                      className="product-plan-term"
                      aria-pressed={selectedTier?.months === tier.months}
                      onClick={() =>
                        setSelectedTerm({ productId: product.id, months: tier.months })
                      }
                    >
                      {tier.months} {translate("months")}
                    </button>
                  ))}
                </div>

                {selectedTier ? (
                  <div className="product-plan-summary" aria-live="polite">
                    {selectedTier.discount_amount > 0 ? (
                      <>
                        <p>
                          <span className="strike">
                            {formatCurrency(installmentPlan.retail_price, "LKR", language)}
                          </span>{" "}
                          <strong>
                            {formatCurrency(selectedTier.net_total, "LKR", language)}
                          </strong>
                        </p>
                        <p>
                          {translate("Save")}{" "}
                          {formatCurrency(selectedTier.discount_amount, "LKR", language)}
                        </p>
                      </>
                    ) : (
                      <p>
                        {translate("Plan total")}:{" "}
                        <strong>
                          {formatCurrency(selectedTier.net_total, "LKR", language)}
                        </strong>
                      </p>
                    )}
                    {selectedTier.down_payment > 0 ? (
                      <p>
                        {translate("Down payment")}:{" "}
                        {formatCurrency(selectedTier.down_payment, "LKR", language)}
                      </p>
                    ) : null}
                    <p>
                      {translate("Monthly installment")}:{" "}
                      <strong>
                        {formatCurrency(selectedTier.monthly_amount, "LKR", language)}
                      </strong>{" "}
                      × {selectedTier.months} {translate("months")}
                    </p>
                  </div>
                ) : null}
              </section>
            ) : !currentPlanResult ? (
              <p className="installment-state" role="status">
                {translate("Checking installment options...")}
              </p>
            ) : null}

            <div className={`product-stock ${product.stockStatus}`}>
              <span className={`stock-dot ${product.stockStatus}`} />

              {product.stockStatus === "in_stock"
                ? translate("In stock")
                : product.stockStatus === "pre_order"
                  ? translate("Available for pre-order")
                  : translate("Currently unavailable")}
            </div>
            <div className="quantity-control">
            <span>{translate("Quantity")}</span>
            <div>
              <button
                type="button"
                aria-label={translate("Decrease quantity")}
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >
                −
              </button>
              <strong>{quantity}</strong>
              <button
                type="button"
                aria-label={translate("Increase quantity")}
                onClick={() =>
                  setQuantity(Math.min(Math.max(product.stock, 1), quantity + 1))
                }
              >
                +
              </button>
            </div>
          </div>
            
          <div className="buy-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isOutOfStock}
              onClick={() => {
                if (isOutOfStock) return;

                const added = addItem({
                  productId: product.id,
                  product,
                  quantity,
                });

                if (added) {
                  showToast(translate("Item added to cart"), "success");
                } else {
                  showToast(
                    translate("Maximum available stock reached"),
                    "error"
                  );
                }
              }}
            >
              {isOutOfStock
                ? translate("Unavailable")
                : translate("Add to cart")}
            </button>

            <a
              className="btn btn-secondary whatsapp-action"
              href={`https://wa.me/94712061850?text=${encodeURIComponent(
                `I need a quotation for ${product.name}`
              )}`}
            >
              <Image
                src="/images/social/whatsapp.png"
                alt=""
                width={18}
                height={18}
              />
              {translate("Ask on WhatsApp")}
            </a>
          </div>

            <div className="detail-trust">
            <span>✓ {translate("Island-wide delivery")}</span>
            <span>✓ {translate("Genuine parts support")}</span>
            <span>✓ {translate("Technician guidance")}</span>
          </div>
          </aside>
        </div>
        <section className="detail-lower-grid">
          <div className="page-card">
            <p className="eyebrow">{translate("Technical information")}</p>
            <h2>{translate("Specifications")}</h2>

            <dl className="spec-list">
              {Object.entries(product.specs).map(([label, value]) => (
                <div key={label}>
                  <dt>{translate(label)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div>
                <dt>{translate("SKU")}</dt>
                <dd>{product.sku}</dd>
              </div>
            </dl>
          </div>

          <div className="page-card">
            <p className="eyebrow">{translate("Choosing the right machine")}</p>
            <h2>{translate("Need help comparing?")}</h2>
            <p>
              {translate("Tell us about your operation, fabric weight and output target. Our team can recommend the right machine and accessories for your workshop.")}
            </p>
            <Link href="/contact" className="btn btn-primary">
              {translate("Request expert advice")}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
