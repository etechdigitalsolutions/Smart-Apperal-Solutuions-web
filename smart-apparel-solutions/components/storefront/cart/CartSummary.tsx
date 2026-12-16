"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/hooks/useCart";
import { formatCurrency } from "@/lib/utils/helpers";

export default function CartSummary() {
  const { subtotal } = useCart();
  const { language, translate } = useLanguage();

  return (
    <aside className="cart-summary">
      <h2>{translate("Order summary")}</h2>

      <div className="cart-summary-section">
        <p className="cart-summary-hint">
          {translate("You can add order notes during checkout.")}
        </p>
      </div>

      <p className="cart-summary-hint">
        {translate("Shipping and final pricing will be confirmed by our sales team.")}
      </p>

      <div className="cart-summary-subtotal">
        <strong>{translate("Subtotal")}:</strong>
        <span>{formatCurrency(subtotal, "LKR", language)}</span>
      </div>

      <Link href="/checkout" className="btn btn-primary cart-checkout-btn">
        <ShoppingBag size={20} aria-hidden="true" />
        {translate("Checkout")}
      </Link>
    </aside>
  );
}