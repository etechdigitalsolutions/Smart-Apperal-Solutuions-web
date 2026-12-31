"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/utils/helpers";
import { fetchProducts } from "@/lib/api/catalog";
import { createQuotation } from "@/services/quotationService";
import type { Product } from "@/types";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";

type SubmissionState =
  | { status: "idle" | "submitting" | "missing-items" | "error" }
  | { status: "success"; reference: string };

export default function QuotationPage() {
  const { user, isHydrated } = useAuth();
  const { showToast } = useToast();
  const { translate } = useLanguage();
  const [selected, setSelected] = useState<
    Record<string, number | "">
  >({});
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submissionState, setSubmissionState] = useState<SubmissionState>({
    status: "idle",
  });
  const submissionInFlight = useRef(false);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => {
        if (active) setLiveProducts(items);
      })
      .catch(() => {
        if (active) setLoadError("Unable to load current products for a quotation.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);
  const sourceProducts = liveProducts;

  const filteredProducts = sourceProducts.filter((product) =>
  product.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInFlight.current) return;
    if (!user || user.role !== "customer") {
      setSubmissionState({ status: "error" });
      return;
    }

    const items = sourceProducts.flatMap((product) => {
      const quantity = Number(selected[product.id] || 0);
      if (quantity < 1) return [];
      const itemId = Number(product.id);
      if (!Number.isSafeInteger(itemId) || itemId < 1) return [];
      return [{ itemId, quantity }];
    });
    if (!items.length) {
      setSubmissionState({ status: "missing-items" });
      return;
    }

    const formData = new FormData(event.currentTarget);
    submissionInFlight.current = true;
    setSubmissionState({ status: "submitting" });
    try {
      const quotation = await createQuotation({
        name: String(formData.get("name") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim(),
        notes: String(formData.get("notes") ?? "").trim(),
        items,
      });
      setSelected({});
      setSubmissionState({
        status: "success",
        reference: quotation.reference,
      });
      showToast(
        {
          type: "success",
          message: translate("Quotation request submitted successfully"),
        },
      );
    } catch {
      setSubmissionState({ status: "error" });
      showToast(
        translate("Unable to submit your quotation request. Please try again."),
        "error",
      );
    } finally {
      submissionInFlight.current = false;
    }
  }

  return (
    <main className="page-shell">
      <div className="container quotation-layout">
        <div className="page-heading">
          <p className="eyebrow">Request pricing</p>
          <h1>Quotation request</h1>
          <p>Select products and quantities. No payment is required to submit a request.</p>
        </div>
        <form className="page-card quotation-form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              Name
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={user?.name ?? ""}
              />
            </label>
            <label>
              Phone
              <input name="phone" required type="tel" maxLength={32} />
            </label>
            <label className="form-span-two">
              Email
              <input
                name="email"
                required
                type="email"
                maxLength={254}
                defaultValue={user?.email ?? ""}
              />
            </label>
            <label className="form-span-two">
              Additional notes
              <textarea name="notes" rows={4} maxLength={2000} />
            </label>
          </div>
          <div className="quotation-products">
            <div className="quotation-product-search">
              <input
                type="search"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Search products by name or model..."
                aria-label="Search products by name or model"
              />
            </div>

            {isLoading ? (
              <p role="status">Loading current products...</p>
            ) : null}

            {loadError ? (
              <p className="form-feedback form-error" role="alert">
                {loadError}
              </p>
            ) : null}

            {!isLoading && !loadError && !sourceProducts.length ? (
              <p>No products are currently available.</p>
            ) : null}

            {!isLoading &&
              !loadError &&
              sourceProducts.length > 0 &&
              filteredProducts.length === 0 && (
                <p className="quotation-no-results">
                  No products found. Try another product name or model.
                </p>
              )}

            <div className="quotation-product-list">
              {!isLoading &&
                !loadError &&
                filteredProducts.map((product) => (
                  <div key={product.id} className="quotation-product">
                    <span>
                      <strong>{product.name}</strong>
                      <small>{formatCurrency(product.price)}</small>
                    </span>

                    <div className="quotation-quantity-controls">
                      <button
                        type="button"
                        className="quotation-quantity-btn"
                        aria-label={`Decrease quantity for ${product.name}`}
                        disabled={!selected[product.id] || selected[product.id] === ""}
                        onClick={() =>
                          setSelected((current) => ({
                            ...current,
                            [product.id]: Math.max(
                              0,
                              Number(current[product.id] || 0) - 1,
                            ),
                          }))
                        }
                      >
                        −
                      </button>

                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        minLength={0}
                        maxLength={3}
                        placeholder="0"
                        value={selected[product.id] ?? ""}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/\D/g, "");

                          if (digits === "") {
                            setSelected((current) => ({
                              ...current,
                              [product.id]: "",
                            }));
                            return;
                          }

                          const normalisedValue = digits.replace(/^0+/, "");
                          const quantity = Math.min(
                            999,
                            Number(normalisedValue || 0),
                          );

                          setSelected((current) => ({
                            ...current,
                            [product.id]: quantity,
                          }));
                        }}
                        aria-label={`Quantity for ${product.name}`}
                      />

                      <button
                        type="button"
                        className="quotation-quantity-btn"
                        aria-label={`Increase quantity for ${product.name}`}
                        disabled={Number(selected[product.id] || 0) >= 999}
                        onClick={() =>
                          setSelected((current) => ({
                            ...current,
                            [product.id]: Math.min(
                              999,
                              Number(current[product.id] || 0) + 1,
                            ),
                          }))
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={
              isLoading ||
              Boolean(loadError) ||
              !sourceProducts.length ||
              submissionState.status === "submitting" ||
              !isHydrated ||
              !user ||
              user.role !== "customer"
            }
            aria-busy={submissionState.status === "submitting"}
          >
            {submissionState.status === "submitting"
              ? "Submitting..."
              : "Submit quotation request"}
          </button>
          {!isHydrated || !user || user.role !== "customer" ? (
            <p className="form-feedback" role="status">
              Sign in with a customer account to submit a quotation request.{" "}
              <Link href="/login">Sign in</Link>
            </p>
          ) : null}
          {submissionState.status === "submitting" ? (
            <p className="form-feedback" role="status">
              Sending your quotation request...
            </p>
          ) : null}
          {submissionState.status === "missing-items" ? (
            <div className="form-feedback form-error" role="alert">
              Select at least one product and quantity for your quotation.
            </div>
          ) : null}
          {submissionState.status === "error" ? (
            <div className="form-feedback form-error" role="alert">
              We could not send your request right now. Please call us on 071
              206 1850.
            </div>
          ) : null}
          {submissionState.status === "success" ? (
            <div className="form-feedback form-success" role="status">
              <p>
                Your quotation request was submitted successfully. Reference:{" "}
                <strong>{submissionState.reference}</strong>.
              </p>
            </div>
          ) : null}
        </form>
        {user ? <Link href="/account/quotations" className="link-arrow">View my quotation history →</Link> : null}
      </div>
    </main>
  );
}
