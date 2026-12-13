"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Plus, Tag } from "lucide-react";
import { useToast } from "@/context/ToastContext";

import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { formatCurrency } from "@/lib/utils/helpers";
import { formatKokoInstallment } from "@/lib/utils/koko";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Product } from "@/types";

export default function ProductCard({ product }: { product: Product }) {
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

  const remainingStock = Math.max(
    0,
    Number(product.stock) - currentCartQuantity
  );

  const isMaxStockReached = remainingStock === 0;
  const { wishlist, toggle } = useWishlist();
  const { user } = useAuth();
  const router = useRouter();
  const [wishlistMessage, setWishlistMessage] = useState("");
  const isWishlisted = wishlist.includes(product.id);
  const savings =
  product.comparePrice && product.comparePrice > product.price
    ? product.comparePrice - product.price
    : 0;
  const discountPercent = savings > 0 && product.comparePrice
    ? Math.round((savings / product.comparePrice) * 100)
    : 0;

  const labelBadges = product.badges.filter((b) => !b.includes("%") && b !== "Out of Stock");

  return (
    <article className="product-card">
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
          {savings > 0 && (
            <span className="badge-off">
              <Tag size={14} /> {discountPercent}% off · Save {formatCurrency(savings)}
            </span>
          )}
          {labelBadges.map((badge) => (
            <span key={badge} className="badge badge-new">{badge}</span>
          ))}
          {isUnavailable && (
            <span className="badge badge-soldout">Coming Soon</span>
          )}
        </div>

        <motion.button type="button" whileTap={{ scale: 0.88 }} className={`product-favorite ${isWishlisted ? "is-wishlisted" : ""}`} aria-label={`${isWishlisted ? "Remove" : "Save"} ${product.name}`} onClick={() => {
          if (!user) {
            sessionStorage.setItem("pending-wishlist-product", product.id);
            router.push("/login?returnTo=%2Faccount");
            return;
          }
          toggle(product.id);
          setWishlistMessage(isWishlisted ? "Removed from this device's wishlist" : "Saved on this device only");
          window.setTimeout(() => setWishlistMessage(""), 2200);
        }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={isWishlisted ? "saved" : "empty"} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
              <Heart size={17} fill={isWishlisted ? "currentColor" : "none"} />
            </motion.span>
          </AnimatePresence>
          <span className="sr-only">{isWishlisted ? "Saved" : "Save"}</span>
        </motion.button>
        {wishlistMessage ? <span className="wishlist-toast" role="status">{wishlistMessage}</span> : null}
      </div>

      <div className="product-body">
        <p className="product-brand">{product.brand}</p>
        <h3>{product.name}</h3>

        <div className="product-pricing">
          <strong>{formatCurrency(product.price)}</strong>
          {product.comparePrice && product.comparePrice > product.price ? <span className="strike">{formatCurrency(product.comparePrice)}</span> : null}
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
            Coming Soon
          </div>
        ) : remainingStock > 0 ? (
          <div className="product-stock is-in_stock">
            <span className="stock-dot" aria-hidden="true" />
            In stock · {remainingStock} available
          </div>
        ) : (
          <div className="product-stock is-unavailable">
            <span className="stock-dot" aria-hidden="true" />
            Out of stock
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
                showToast("Item added to cart", "success");
              } else {
                showToast("Maximum available stock reached", "error");
              }
            }}
          >
            {isUnavailable
              ? "Coming Soon"
              : isMaxStockReached
                ? "Maximum stock reached"
                : <><Plus size={15} /> Add to cart</>}
          </motion.button>
          <Link href={`/products/${product.slug}`} className="btn btn-small-outline btn-small">
            Read more
          </Link>
        </div>
      </div>
    </article>
  );
}
