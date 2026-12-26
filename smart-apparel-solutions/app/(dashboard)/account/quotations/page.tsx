"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package, ChevronDown, ChevronUp } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/lib/utils/helpers";
import {
  listQuotations,
  type QuotationRecord,
} from "@/services/quotationService";

function formatDate(value?: string, language: string = "en"): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  const locale =
    language === "si"
      ? "si-LK"
      : language === "ta"
        ? "ta-LK"
        : "en-LK";

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString(locale);
}

function formatStatus(status?: string): string {
  if (!status) return "Pending";

  return status
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusClass(status?: string): string {
  const normalized = (status ?? "pending")
    .toLowerCase()
    .replace(/[_\s-]/g, "");

  if (normalized === "quoted") return "quoted";

  if (
    ["approved", "accepted", "converted"].includes(normalized)
  ) {
    return "approved";
  }

  if (["rejected", "declined", "cancelled"].includes(normalized)) {
    return "rejected";
  }

  return "pending";
}

export default function QuotationHistoryPage() {
  const { translate, language } = useLanguage();

  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [expandedQuotation, setExpandedQuotation] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;

    listQuotations()
      .then((records) => {
        if (active) setQuotations(records);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <AccountPanel
      title={translate("My quotations")}
      description={translate(
        "View quotation requests and their current status."
      )}
    >
      {isLoading && (
        <p role="status">
          {translate("Loading your quotations...")}
        </p>
      )}

      {hasError && (
        <div className="form-feedback form-error" role="alert">
          <p>
            {translate("We could not load your quotations right now.")}
          </p>

          <Link className="btn btn-small-outline" href="/login">
            {translate("Sign in")}
          </Link>
        </div>
      )}

      {!isLoading && !hasError && quotations.length === 0 && (
        <div className="empty-state" role="status">
          <h2>{translate("No quotations yet")}</h2>

          <p>
            {translate("Your quotation requests will appear here.")}
          </p>

          <Link href="/quotations" className="btn btn-primary">
            {translate("Request a quotation")}
          </Link>
        </div>
      )}

      {!isLoading && !hasError && quotations.length > 0 && (
        <div className="quotation-list">
          {quotations.map((quotation) => {
            const quotationId = String(quotation.quotation_id);
            const isExpanded = expandedQuotation === quotationId;

            const status = formatStatus(quotation.status);
            const statusClass = getStatusClass(quotation.status);

            const quotationItems = quotation.quotation_items ?? [];

            const showPricing = [
              "quoted",
              "approved",
              "accepted",
              "converted",
            ].includes(statusClass);

            const quotedTotal = Number(quotation.quoted_total);

            return (
              <div
                className="quotation-entry"
                key={quotationId}
              >
                <article className="quotation-list-card">
                  <div className="quotation-list-icon">
                    <Package size={21} />
                  </div>

                  <div className="quotation-list-info">
                    <strong>
                      {translate("Reference")}: {quotation.reference}
                    </strong>

                    <small>
                      {translate("Requested on")}{" "}
                      {translate(formatDate(quotation.created_at, language))}
                    </small>

                    {showPricing && (
                      <span className="quotation-list-total">
                        {translate("Quoted total")}:{" "}
                        {Number.isFinite(quotedTotal) && quotedTotal > 0
                          ? formatCurrency(quotedTotal)
                          : translate("Not yet provided")}
                      </span>
                    )}
                  </div>

                  <span
                    className={`status-pill quotation-status ${statusClass}`}
                  >
                    {translate(status)}
                  </span>

                  <button
                    type="button"
                    className="btn btn-small-outline quotation-view-btn"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedQuotation((current) =>
                        current === quotationId ? null : quotationId
                      )
                    }
                  >
                    {isExpanded
                      ? translate("Hide details")
                      : translate("View details")}

                    {isExpanded ? (
                      <ChevronUp size={15} />
                    ) : (
                      <ChevronDown size={15} />
                    )}
                  </button>
                </article>

                {isExpanded && (
                  <section
                    className="quotation-expanded-details"
                    aria-label={translate("Quotation details")}
                  >
                    <div className="quotation-detail-heading">
                      <div>
                        <p className="eyebrow">
                          {translate("Quotation details")}
                        </p>

                        <h3>{quotation.reference}</h3>
                      </div>
                    </div>

                    <div className="quotation-detail-meta">
                      <p>
                        <strong>{translate("Requested on")}:</strong>{" "}
                        {translate(formatDate(quotation.created_at, language))}
                      </p>
                    </div>

                    <div className="quotation-detail-section">
                      <h4>{translate("Requested items")}</h4>

                      {quotationItems.length > 0 ? (
                        <div className="quotation-detail-items">
                          {quotationItems.map((item, index) => {
                            const unitPrice = Number(
                              item.snapshot_unit_price
                            );

                            return (
                              <div
                                className="quotation-detail-item"
                                key={
                                  item.quotation_item_id ??
                                  `${item.item_id}-${index}`
                                }
                              >
                                <div>
                                  <strong>{item.item_name}</strong>

                                  <small>
                                    {translate("Quantity")}: {item.quantity}
                                  </small>
                                </div>

                                {showPricing && (
                                  <div className="quotation-item-pricing">
                                    <small>
                                      {translate("Unit price")}:{" "}
                                      {unitPrice > 0
                                        ? formatCurrency(unitPrice)
                                        : translate("Not yet priced")}
                                    </small>

                                    <strong>
                                      {unitPrice > 0
                                        ? formatCurrency(
                                            unitPrice * item.quantity
                                          )
                                        : translate("Not yet priced")}
                                    </strong>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p>{translate("No quotation items available.")}</p>
                      )}
                    </div>

                    {quotation.notes && (
                      <div className="quotation-detail-section">
                        <h4>{translate("Your notes")}</h4>

                        <p className="quotation-customer-notes">
                          {quotation.notes}
                        </p>
                      </div>
                    )}

                    {quotation.admin_message && (
                      <div className="quotation-admin-message">
                        <h4>{translate("Message from staff")}</h4>

                        <p>{quotation.admin_message}</p>
                      </div>
                    )}

                    {showPricing && (
                      <div className="quotation-detail-total">
                        <span>
                          {translate("Final quoted total")}
                        </span>

                        <strong>
                          {Number.isFinite(quotedTotal) && quotedTotal > 0
                            ? formatCurrency(quotedTotal)
                            : translate("Not yet provided")}
                        </strong>
                      </div>
                    )}
                  </section>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AccountPanel>
  );
}
