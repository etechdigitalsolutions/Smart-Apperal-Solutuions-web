
"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api/client";
import { orderService, type TrackedOrder } from "@/services/orderService";
import { useLanguage } from "@/context/LanguageContext";

type LookupState =
  | {
      status: "idle" | "loading" | "invalid" | "not-found" | "unavailable";
    }
  | { status: "found"; order: TrackedOrder };

function formatStatus(status: string): string {
  return status
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function TrackOrderPage() {
  const { translate } = useLanguage();

  const [lookupState, setLookupState] = useState<LookupState>({
    status: "idle",
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const reference = String(formData.get("reference") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();

    if (!reference || !phone) {
      setLookupState({ status: "invalid" });
      return;
    }

    setLookupState({ status: "loading" });

    try {
      const result = await orderService.track({ reference, phone });
      setLookupState({ status: "found", order: result.data });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setLookupState({ status: "not-found" });
        return;
      }
      setLookupState({ status: "unavailable" });
    }
  }

  return (
    <main className="page-shell">
      <div className="container narrow-content">
        <div className="page-heading">
          <p className="eyebrow">{translate("Delivery updates")}</p>
          <h1>{translate("Track your order")}</h1>
          <p>
            {translate(
              "Enter your order reference number and phone number to track your order."
            )}
          </p>
        </div>

        <form className="tracking-form page-card" onSubmit={handleSubmit}>
          <label>
            {translate("Order reference")}
            <input
              name="reference"
              required
              placeholder="SAS-000123"
              autoComplete="off"
            />
          </label>

          <label>
            {translate("Phone number")}
            <input
              name="phone"
              type="tel"
              required
              placeholder="07x xxx xxxx"
              autoComplete="tel"
            />
          </label>

          <button
            className="btn btn-primary"
            type="submit"
            disabled={lookupState.status === "loading"}
            aria-busy={lookupState.status === "loading"}
          >
            {lookupState.status === "loading"
              ? translate("Checking...")
              : translate("Check status")}
          </button>
        </form>

        {lookupState.status === "loading" ? (
          <p className="form-feedback" role="status">
            {translate("Checking your order...")}
          </p>
        ) : null}

        {lookupState.status === "not-found" ? (
          <div className="form-feedback form-error" role="alert">
            <p>
              {translate(
                "We could not find an order with these details. Please check the reference number and phone number."
              )}
            </p>
          </div>
        ) : null}

        {lookupState.status === "invalid" ? (
          <div className="form-feedback form-error" role="alert">
            <p>
              {translate(
                "Enter both your order reference and phone number.",
              )}
            </p>
          </div>
        ) : null}

        {lookupState.status === "unavailable" ? (
          <div className="form-feedback form-error" role="alert">
            <p>
              {translate(
                "We could not check your order right now. Please call 071 206 1850."
              )}
            </p>
          </div>
        ) : null}

        {lookupState.status === "found" ? (
        <div className="form-feedback form-success tracking-result">
          <div className="tracking-status-row">
            <span className="tracking-status-label">
              {translate("Order status")}
            </span>

            <span className="tracking-status-value">
              {translate(formatStatus(lookupState.order.status))}
            </span>
          </div>

          <div className="tracking-result-details">
            <p>
              {translate("Order reference")}: {lookupState.order.reference}
            </p>

            {lookupState.order.tracking_number ? (
              <p>
                {translate("Tracking number")}:{" "}
                {lookupState.order.tracking_number}
              </p>
            ) : null}

            <p>
              {translate("Order date")}:{" "}
              {new Date(lookupState.order.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
      ) : null}
      </div>
    </main>
  );
}
