
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useCart } from "@/hooks/useCart";
import type { CheckoutFormData } from "@/components/storefront/checkout/CheckoutForm";
import { useLanguage } from "@/context/LanguageContext";

export default function OrderConfirmationPage() {
  const router = useRouter();
  const { clearCart } = useCart();
  const { translate } = useLanguage();

  const [customer, setCustomer] = useState<CheckoutFormData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [orderReference, setOrderReference] = useState("");
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    let frame: number | undefined;
    try {
      const savedDetails = sessionStorage.getItem("checkoutDetails");
      const savedReference = sessionStorage.getItem("orderReference");

      if (!savedDetails || !savedReference) {
        router.replace("/checkout");
        return;
      }

      const parsed = JSON.parse(savedDetails) as CheckoutFormData;

      const isPickup = parsed.delivery === "pickup";

      if (
        !parsed.fullName?.trim() ||
        !parsed.email?.trim() ||
        !parsed.phone?.trim() ||
        (!isPickup &&
          (!parsed.line1?.trim() ||
            !parsed.city?.trim() ||
            !parsed.postalCode?.trim() ||
            !parsed.country?.trim()))
      ) {
        sessionStorage.removeItem("checkoutDetails");
        router.replace("/checkout");
        return;
      }

      frame = window.requestAnimationFrame(() => {
        processed.current = true;
        setOrderReference(savedReference);
        setCustomer(parsed);
        clearCart();
        sessionStorage.removeItem("checkoutDetails");
        setIsLoading(false);
      });
    } catch {
      router.replace("/checkout");
    }
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [clearCart, router]);

  if (isLoading) {
    return (
      <main className="page-shell">
        <div className="container narrow-content">
          <p>{translate("Loading confirmation...")}</p>
        </div>
      </main>
    );
  }

  if (!customer) return null;

  const isPickup = customer.delivery === "pickup";

  return (
    <main className="page-shell">
      <div className="container narrow-content">
        <div className="success-panel co-confirm">
          <div className="co-confirm-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="eyebrow">{translate("Order confirmed")}</p>

          <h1>{translate("Thank you for your order!")}</h1>

          <p>
            {translate(
              "Your order has been placed successfully and is being processed. Our team will contact you with updates about delivery and payment."
            )}
          </p>

          <div className="co-order-reference">
            <span>{translate("Order reference:")}</span>
            <strong>{orderReference}</strong>
          </div>

          <div className="co-confirm-details">
            <section>
              <h2>{translate("Contact")}</h2>
              <p>{customer.fullName}</p>
              <p>{customer.email}</p>
              <p>{customer.phone}</p>
            </section>

            <section>
              <h2>
                {translate(isPickup ? "Pickup" : "Shipping address")}
              </h2>

              {isPickup ? (
                <p>
                  {translate(
                    "We will confirm the pickup location, date and time."
                  )}
                </p>
              ) : (
                <>
                  <p>{customer.line1}</p>
                  {customer.line2 && <p>{customer.line2}</p>}
                  <p>
                    {customer.city}
                    {customer.state ? `, ${customer.state}` : ""}{" "}
                    {customer.postalCode}
                  </p>
                  <p>{customer.country}</p>
                </>
              )}
            </section>

            <section className="co-confirm-wide">
              <h2>{translate("Preferences")}</h2>

              <p>
                {translate("Delivery")}:{" "}
                {translate(isPickup ? "Pickup" : "Ship")}
              </p>

              <p>
                {translate("Contact via")} {translate(customer.contact)}
              </p>

              <p>
                {translate("Payment")}: {translate(customer.payment)}
              </p>

              {customer.notes && (
                <p>
                  {translate("Notes")}: {customer.notes}
                </p>
              )}
            </section>
          </div>

          <p className="co-confirm-note">
            {translate(
              "Thank you for choosing Smart Apparel Solutions. We appreciate your order and look forward to serving you."
            )}
          </p>

          <Link href="/products" className="btn btn-primary">
            {translate("Browse more equipment")}
          </Link>
        </div>
      </div>
    </main>
  );
}
