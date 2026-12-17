
"use client";

import { useState, type FormEvent } from "react";
import { useCart } from "@/hooks/useCart";
import { formatCurrency } from "@/lib/utils/helpers";
import { useLanguage } from "@/context/LanguageContext";
import ManagedImage from "@/components/ui/ManagedImage";
import type { DeliveryMethod } from "@/components/storefront/checkout/CheckoutForm";

interface CheckoutSummaryProps {
  delivery: DeliveryMethod;
}

export default function CheckoutSummary({
  delivery,
}: CheckoutSummaryProps) {
  const { language, translate } = useLanguage();
  const { items, itemCount, subtotal } = useCart();
  const [promoCode, setPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState("");

  const savings = items.reduce((sum, item) => {
    const compare = item.product.comparePrice ?? 0;
    return compare > item.product.price
      ? sum + (compare - item.product.price) * item.quantity
      : sum;
  }, 0);

  function applyPromoCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!promoCode.trim()) {
      setPromoMessage(translate("Enter a promo code."));
      return;
    }
    setPromoMessage(
      translate("Coupon validation is temporarily unavailable. Please try again later."),
    );
  }

  return (
    <section className="co-summary" aria-label={translate("Order summary")}>
      <ul className="co-items">
        {items.map((item) => {
          const { product } = item;
          const lineTotal = product.price * item.quantity;
          const compare = product.comparePrice ?? 0;
          const onSale = compare > product.price;

          return (
            <li
              key={`${item.productId}-${item.size ?? ""}-${item.color ?? ""}`}
              className="co-item"
            >
              <div className="co-thumb">
                <div className="co-thumb-img">
                  <ManagedImage
                    src={product.images[0]}
                    alt={product.name}
                    fill
                    sizes="64px"
                  />
                </div>
                <span className="co-qty" aria-label={`${translate("Quantity")} ${item.quantity}`}>
                  {item.quantity}
                </span>
              </div>

              <div className="co-item-info">
                <p className="co-item-name">{product.name}</p>
                {(item.size || item.color) && (
                  <p className="co-item-meta">
                    {[item.size, item.color].filter(Boolean).join(" / ")}
                  </p>
                )}
              </div>

              <div className="co-item-price">
                {onSale && <s>{formatCurrency(compare * item.quantity, "LKR", language)}</s>}
                <span>{formatCurrency(lineTotal, "LKR", language)}</span>
              </div>
            </li>
          );
        })}
      </ul>

      <form className="co-promo" onSubmit={applyPromoCode}>
        <label className="co-promo-label" htmlFor="checkout-promo-code">
          {translate("Promo code")}
        </label>
        <div className="co-promo-controls">
          <input
            id="checkout-promo-code"
            name="promoCode"
            type="text"
            autoComplete="off"
            value={promoCode}
            onChange={(event) => {
              setPromoCode(event.target.value);
              setPromoMessage("");
            }}
          />
          <button type="submit">{translate("Apply")}</button>
        </div>
        {promoMessage ? (
          <p className="co-promo-message is-error" role="alert">
            {promoMessage}
          </p>
        ) : null}
      </form>

      <div className="co-totals">
        <div className="co-row">
          <span>
            {translate("Subtotal")} · {itemCount}{" "}
            {translate(itemCount === 1 ? "item" : "items")}
          </span>
          <span>{formatCurrency(subtotal, "LKR", language)}</span>
        </div>

        <div className="co-row co-row-muted">
          <span>
            {translate(delivery === "pickup" ? "Pickup" : "Shipping")}
          </span>
          <span>
            {translate(
              delivery === "pickup" ? "FREE" : "Confirmed by our sales team"
            )}
          </span>
        </div>
        <div className="co-row co-row-total">
          <strong>{translate("Total")}</strong>
          <strong>{formatCurrency(subtotal, "LKR", language)}</strong>
        </div>

        {savings > 0 && (
          <p className="co-savings">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <circle cx="8" cy="8" r="1.4" fill="currentColor" />
            </svg>
            {translate("Product savings")} {formatCurrency(savings, "LKR", language)}
          </p>
        )}
      </div>
    </section>
  );
}
