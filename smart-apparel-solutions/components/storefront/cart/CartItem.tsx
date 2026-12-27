"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/hooks/useCart";
import { formatCurrency } from "@/lib/utils/helpers";
import type { CartItem as CartItemType } from "@/types";
import ManagedImage from "@/components/ui/ManagedImage";
import { useToast } from "@/context/ToastContext";

interface CartItemProps {
  item: CartItemType;
}

export default function CartItem({ item }: CartItemProps) {
  const { updateQuantity, removeItem } = useCart();
  const { showToast } = useToast();
  const { language, translate } = useLanguage();
  const { product } = item;

  const lineTotal = product.price * item.quantity;
  const atMin = item.quantity <= 1;
  const atMax = item.quantity >= Math.max(0, Number(product.stock) || 0);

  const handleDecrease = () => {
    if (atMin) return;
    updateQuantity(item.productId, item.quantity - 1, item.size, item.color);
    showToast(translate("Cart updated successfully"), "success");
  };

  const handleIncrease = () => {
    if (atMax) return;
    updateQuantity(item.productId, item.quantity + 1, item.size, item.color);
    showToast(translate("Cart updated successfully"), "success");
  };

  const handleRemove = () => {
    removeItem(item.productId, item.size, item.color);
    showToast(translate("Item removed from cart"), "success");
  };

  return (
    <article className="cart-item">
      <Link
        href={`/products/${product.slug}`}
        className="cart-item-media"
        aria-label={product.name}
      >
        <ManagedImage
          src={product.images[0]}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 96px, 140px"
        />
      </Link>

      <div className="cart-item-info">
        <div className="cart-item-top">
          <div>
            <p className="cart-item-brand">{product.brand}</p>
            <h3 className="cart-item-name">
              <Link href={`/products/${product.slug}`}>{product.name}</Link>
            </h3>
          </div>

          <strong className="cart-item-price">
            {formatCurrency(product.price, "LKR", language)}
          </strong>
        </div>

        <div className="cart-item-meta">
          {item.size && <p>{translate("Size")}: {item.size}</p>}
          {item.color && <p>{translate("Color")}: {item.color}</p>}
        </div>

        <strong className="cart-item-price">
          {formatCurrency(product.price, "LKR", language)}
        </strong>

        <div className="cart-item-controls">
          <div className="qty-stepper">
            <button
              type="button"
              onClick={handleDecrease}
              disabled={atMin}
              aria-label={`${translate("Decrease quantity of")} ${product.name}`}
            >
              <Minus size={16} aria-hidden="true" />
            </button>

            <span aria-live="polite">{item.quantity}</span>

            <button
              type="button"
              onClick={handleIncrease}
              disabled={atMax}
              aria-label={`${translate("Increase quantity of")} ${product.name}`}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          {atMax && (
            <p className="cart-stock-limit" role="status">
              {translate("Maximum available stock reached")}
            </p>
          )}

          <button
            type="button"
            className="cart-item-remove"
            onClick={handleRemove}
            aria-label={`${translate("Remove")} ${product.name} ${translate("from cart")}`}
          >
            <Trash2 size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}