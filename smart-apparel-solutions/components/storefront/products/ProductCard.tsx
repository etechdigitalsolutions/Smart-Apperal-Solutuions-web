"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Plus, Tag } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/utils/helpers";
import { formatKokoInstallment } from "@/lib/utils/koko";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Product } from "@/types";

type ProductCardProps = {
  product: Product;
  promotionEndsAt?: string;
  promotionalPricing?: boolean;
};

function getRemainingTime(end: number, now: number) {
  const remaining = Math.max(0, end - now);
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60),
  };
}

export default function ProductCard({
  product,
  promotionEndsAt,
  promotionalPricing = false,
}: ProductCardProps) {
  const { showToast } = useToast();
  const mediaImage = product.images[0] || "/images/logo/smart-apperal-logo.png";
  const isUnavailable =
   product.stockStatus === "out_of_stock" ||
   product.stockStatus === "pre_order";
  const { addItem, items } = useCart();

  const cartItem = items.find(
    (item) => item.productId === product.id
  );

  const currentCartQuantity = cartItem?.quantity ?? 0;
  const isMaxStockReached =
    currentCartQuantity >= product.stock;
  const { wishlist, toggle } = useWishlist();
  const { user } = useAuth();
  const { language, translate } = useLanguage();
  const [countdownNow, setCountdownNow] = useState<number | null>(null);
  const router = useRouter();
  const isWishlisted = wishlist.includes(product.id);
  const savings =
  product.comparePrice && product.comparePrice > product.price
    ? product.comparePrice - product.price
    : 0;
  const discountPercent = savings > 0 && product.comparePrice
    ? Math.round((savings / product.comparePrice) * 100)
    : 0;
  const formatPrice = (amount: number) =>
    formatCurrency(amount, promotionalPricing ? "Rs." : "LKR", language);

  const labelBadges = product.badges.filter((b) => !b.includes("%") && b !== "Out of Stock");
  const promotionEnd = promotionEndsAt ? Date.parse(promotionEndsAt) : Number.NaN;
  const remainingTime = Number.isFinite(promotionEnd) && countdownNow !== null
    ? getRemainingTime(promotionEnd, countdownNow)
    : null;

  useEffect(() => {
    if (!Number.isFinite(promotionEnd)) return;
    const timer = window.setInterval(() => setCountdownNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [promotionEnd]);

  return (
    <article className={`product-card${promotionalPricing ? " is-promotional" : ""}`}>
      <div className="product-media">
        <Link href={`/products/${product.slug}`} aria-label={product.name}>
          <ManagedImage
            src={mediaImage}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          />
          {product.images[1] ? (
            <ManagedImage
              src={product.images[1]}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
              className="product-image-alt"
            />
          ) : null}
        </Link>

        <div className="product-badges">
          {savings > 0 && !promotionalPricing && (
            <span className="badge-off">
              <Tag size={14} /> {discountPercent}% off · Save {formatPrice(savings)}
            </span>
          )}
          {labelBadges.map((badge) => (
          <span key={badge} className="badge badge-new">
            {translate(badge)}
          </span>
        ))}
          {isUnavailable && (
            <span className="badge badge-soldout">{translate("Coming Soon")}</span>
          )}
        </div>

        <motion.button type="button" whileTap={{ scale: 0.88 }} className={`product-favorite ${isWishlisted ? "is-wishlisted" : ""}`} aria-label={`${translate(isWishlisted ? "Remove" : "Save")} ${product.name}`} 
        onClick={async () => {
          if (!user) {
            sessionStorage.setItem("pending-wishlist-product", product.id);
            router.push("/login?returnTo=%2Faccount");
            return;
          }

          const wasWishlisted = isWishlisted;
          const success = await toggle(product.id);

          if (!success) {
            showToast(
              translate("Unable to update your wishlist."),
              "error",
            );
            return;
          }

          showToast(
            translate(
              wasWishlisted
                ? "Item removed from wishlist"
                : "Item added to your wishlist",
            ),
            wasWishlisted ? "error" : "success",
          );
        }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={isWishlisted ? "saved" : "empty"} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
              <Heart size={17} fill={isWishlisted ? "currentColor" : "none"} />
            </motion.span>
          </AnimatePresence>
          <span className="sr-only">{translate(isWishlisted ? "Saved" : "Save")}</span>
        </motion.button>
      </div>

      {Number.isFinite(promotionEnd) ? (
        <div className="product-card-countdown" role="timer" aria-live="off">
          <span className="product-countdown-label">{translate("Offer Ends In")}</span>
          <div className="product-countdown-units">
            {([
              { label: "Days", value: remainingTime ? String(remainingTime.days) : "--" },
              { label: "Hr", value: remainingTime ? String(remainingTime.hours).padStart(2, "0") : "--" },
              { label: "Min", value: remainingTime ? String(remainingTime.minutes).padStart(2, "0") : "--" },
              { label: "Sec", value: remainingTime ? String(remainingTime.seconds).padStart(2, "0") : "--" },
            ] as const).map((unit, index) => (
              <span className="product-countdown-unit" key={unit.label}>
                <small>{translate(unit.label)}</small>
                <strong>{unit.value}</strong>
                {index < 3 ? <span className="product-countdown-separator" aria-hidden="true"></span> : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="product-body">
        <p className="product-brand">{product.brand}</p>
        <h3>{product.name}</h3>

        <div className={`product-pricing${promotionalPricing ? " is-promotional" : ""}`}>
          {promotionalPricing ? (
            <>
              <div className="promotional-price-values">
                {product.comparePrice && product.comparePrice > product.price ? (
                  <span className="strike">{formatPrice(product.comparePrice)}</span>
                ) : null}
                <strong>{formatPrice(product.price)}</strong>
              </div>
              {savings > 0 ? (
                <div className="promotional-price-savings">
                  <span>{translate("SAVE")}</span>
                  <strong>{formatPrice(savings)}</strong>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <strong>{formatPrice(product.price)}</strong>
              {product.comparePrice && product.comparePrice > product.price ? (
                <span className="strike">{formatPrice(product.comparePrice)}</span>
              ) : null}
            </>
          )}
        </div>

        {product.installment ? (
          <div className="product-installment">
            <span>{formatKokoInstallment(product.price)}</span>

            <a
              href={`https://paykoko.com/customer-education?Amount=${(product.price / 3).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              target="_blank"
              rel="noopener noreferrer"
              className="koko-link"
              aria-label="Learn more about Koko installments"
            >
              <Image
                src="/images/payments/koko-logo.png"
                alt="Koko"
                width={38}
                height={18}
                className="koko-logo"
              />
            </a>

            <a
              href={`https://paykoko.com/customer-education?Amount=${(product.price / 3).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              target="_blank"
              rel="noopener noreferrer"
              className="koko-link"
              aria-label="Koko payment information"
            >
              <span className="koko-info-icon" aria-hidden="true">i</span>
            </a>
          </div>
        ) : null}


        {isUnavailable ? (
          <div className="product-stock is-unavailable">
            <span className="stock-dot" aria-hidden="true" />
            {translate("Coming Soon")}
          </div>
        ) : (
          <div className="product-stock is-in_stock">
            <span className="stock-dot" aria-hidden="true" />
            {translate("In stock")}
          </div>
        )}

        <div className="product-actions">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            className="btn btn-primary btn-small"
            disabled={isUnavailable || isMaxStockReached}
            onClick={() => {
              if (isUnavailable || isMaxStockReached) return;

              const added = addItem({
                productId: product.id,
                product,
                quantity: 1,
              });

              if (added) {
                showToast(translate("Item added to cart"), "success");
              } else {
                showToast(translate("Maximum available stock reached"), "error");
              }
            }}
          >
            {isUnavailable
            ? translate("Coming Soon")
            : isMaxStockReached
              ? translate("Maximum stock reached")
              : <><Plus size={15} /> {translate("Add to cart")}</>}
          </motion.button>
          <Link href={`/products/${product.slug}`} className="btn btn-small-outline btn-small">
            {translate("Read more")}
          </Link>
        </div>
      </div>
    </article>
  );
}
