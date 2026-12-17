
"use client";

import { useState, type FormEvent } from "react";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";

type OrderSummary = {
  status?: string;
  tracking_number?: string;
};

type LookupState =
  | { status: "idle" | "loading" | "not-found" | "unavailable" }
  | { status: "found"; order: OrderSummary };

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("94")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function normalizeReference(reference: string): string {
  return reference.trim().toUpperCase();
}

function getOrderReference(order: Record<string, unknown>): string {
  for (const key of ["order_reference", "order_number", "reference"]) {
    const reference = order[key];
    if (typeof reference === "string" && reference.trim()) return reference;
  }
  return "";
}

function getOrderPhone(order: Record<string, unknown>): string {
  const address = order.shipping_address;
  if (
    !address ||
    typeof address !== "object" ||
    !("phone" in address)
  ) {
    return "";
  }
  const phone = address.phone;
  return typeof phone === "string" ? phone : "";
}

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

    if (!reference || !phone) return;

    setLookupState({ status: "loading" });

    try {
      const result = await customerService.getOrders();
      if (!result.success || !Array.isArray(result.data)) {
        setLookupState({ status: "unavailable" });
        return;
      }

      const matchingOrder = result.data.find(
        (order) =>
          normalizeReference(getOrderReference(order)) ===
            normalizeReference(reference) &&
          normalizePhone(getOrderPhone(order)) === normalizePhone(phone),
      );

      if (!matchingOrder) {
        setLookupState({ status: "not-found" });
        return;
      }

      setLookupState({
        status: "found",
        order: {
          status:
            typeof matchingOrder.status === "string"
              ? matchingOrder.status
              : undefined,
          tracking_number:
            typeof matchingOrder.tracking_number === "string"
              ? matchingOrder.tracking_number
              : undefined,
        },
      });
    } catch {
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
              "Enter the reference number from your quotation or delivery confirmation."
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
          <div className="form-feedback form-success" role="status">
            <h2>{translate("Order status")}</h2>
            <p>
              {translate("Status")}:{" "}
              {lookupState.order.status
                ? translate(formatStatus(lookupState.order.status))
                : translate("Not available yet")}
            </p>

            {lookupState.order.tracking_number ? (
              <p>
                {translate("Tracking number")}:{" "}
                {lookupState.order.tracking_number}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}
