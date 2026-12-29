
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import CheckoutForm, {
  type CheckoutFormData,
  type DeliveryMethod,
} from "@/components/storefront/checkout/CheckoutForm";
import CheckoutSummary from "@/components/storefront/checkout/CheckoutSummary";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";

import { orderService } from "@/services/orderService";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function CheckoutPage() {
  const router = useRouter();
  const { items } = useCart();
  const { user, isHydrated } = useAuth();
  const { translate } = useLanguage();
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const shellRef = useRef<HTMLElement>(null);
  const orderKeyRef = useRef("");
  const hasItems = items.length > 0;
  const [delivery, setDelivery] = useState<DeliveryMethod>("ship");

  // Keeps the fixed summary just below the header: it starts under the
  // header block, then follows the sticky header while the page scrolls.
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const header = document.querySelector<HTMLElement>(".site-header");

    const updateTop = () => {
      const shellTop = shell.getBoundingClientRect().top;
      const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      shell.style.setProperty(
        "--checkout-top",
        `${Math.max(shellTop, headerBottom, 0)}px`
      );
    };

    updateTop();
    window.addEventListener("scroll", updateTop, { passive: true });
    window.addEventListener("resize", updateTop);

    return () => {
      window.removeEventListener("scroll", updateTop);
      window.removeEventListener("resize", updateTop);
    };
  }, [hasItems]);

  async function handleCheckout(data: CheckoutFormData) {
    if (items.length === 0 || isSubmitting) return;

    if (!user) {
      setCheckoutError(
        translate("Sign in with your customer account before placing an order.")
      );
      return;
    }

    setIsSubmitting(true);

    try {
      await customerService.saveCart(items);

      const apiResult = await orderService.create({
        idempotencyKey:
          orderKeyRef.current || (orderKeyRef.current = crypto.randomUUID()),
        items: items.map((item) => ({
          itemId: Number(item.productId),
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: data.fullName,
          phone: data.phone || data.billing?.phone || "",
          line1: data.line1 || data.billing?.line1 || "",
          line2: data.line2 || data.billing?.line2 || "",
          city: data.city || data.billing?.city || "",
          state: data.state || "",
          postalCode: data.postalCode || data.billing?.postalCode || "",
          country: data.country || data.billing?.country || "",
        },
        deliveryMethod: data.delivery === "pickup" ? "pickup" : "delivery",
        paymentMethod:
          data.payment === "Visa / MasterCard"
            ? "webxpay"
            : data.payment === "Direct bank transfer"
              ? "bank_transfer"
              : data.payment === "Cheque payments"
                ? "cheque"
                : data.payment === "Koko"
                  ? "koko"
                  : data.delivery === "pickup"
                    ? "cash_on_pickup"
                    : "cash_on_delivery",
        couponCode: null,
        notes: data.notes,
      });

      if (!apiResult.success) {
        throw new Error(apiResult?.message || "Unable to create your order.");
      }

      if (!apiResult.reference) {
        throw new Error("The order service did not return an order reference.");
      }

      orderKeyRef.current = "";
      sessionStorage.setItem("checkoutDetails", JSON.stringify(data));
      sessionStorage.setItem("orderReference", apiResult.reference);

      showToast(translate("Order placed successfully"), "success");
      router.push("/checkout/confirmation");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : translate("Unable to submit your checkout.");
      setCheckoutError(message);
      showToast(translate(message), "error");
      setIsSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <main className="page-shell">
        <div className="container narrow-content">
          <div className="page-heading">
            <p className="eyebrow">{translate("Quotation cart")}</p>
            <h1>{translate("Tell us where to send your setup")}</h1>
            <p>
              {translate(
                "Your cart is empty. Add products before requesting a quotation."
              )}
            </p>
          </div>
          <Link href="/products" className="btn btn-primary">
            {translate("Continue Shopping")}
          </Link>
        </div>
      </main>
    );
  }

  if (!isHydrated) {
    return (
      <main className="page-shell">
        <div className="container narrow-content">
          <p role="status">
            {translate("Checking your customer session…")}
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-shell">
        <div className="container narrow-content">
          <div className="page-heading">
            <p className="eyebrow">
              {translate("Customer account required")}
            </p>
            <h1>{translate("Sign in to place your order")}</h1>
            <p>
              {translate(
                "Orders are linked securely to your verified customer account. Sign in or create an account to continue."
              )}
            </p>
          </div>
          <Link
            href="/login?returnTo=%2Fcheckout"
            className="btn btn-primary"
          >
            {translate("Sign in")}
          </Link>{" "}
          <Link href="/register" className="btn btn-outline">
            {translate("Create an account")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-shell" ref={shellRef}>
      <div className="checkout-main">
        <div className="checkout-main-inner">
          <header className="checkout-intro">
            <div className="checkout-home-link">
              <Link href="/">
                <span aria-hidden="true">←</span>
                {translate("Back to Home")}
              </Link>
            </div>

            <p className="eyebrow">{translate("Quotation cart")}</p>

            <h1>{translate("Tell us where to send your setup")}</h1>

            <p>
              {translate(
                "There is no payment obligation. We will confirm availability and delivery before you commit."
              )}
            </p>
          </header>

          {checkoutError ? (
            <div className="form-feedback form-error" role="alert">
              {translate(checkoutError)}
            </div>
          ) : null}

          <CheckoutForm
            onSubmit={handleCheckout}
            isSubmitting={isSubmitting}
            customerEmail={user.email}
            delivery={delivery}
            onDeliveryChange={setDelivery}
          />
        </div>
      </div>

      <aside className="checkout-aside">
        <div className="checkout-aside-inner">
          <CheckoutSummary delivery={delivery} />
          <p className="co-aside-note">
            {delivery === "pickup"
              ? translate("Free store pickup at our Maharagama showroom.")
              : translate(
                  "Delivery and final pricing will be confirmed by the sales team."
                )}
          </p>
        </div>
      </aside>
    </main>
  );
}
