"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  return status.replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function QuotationHistoryPage() {
  const { translate, language } = useLanguage();

  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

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
      description={translate("View quotation requests and their current status.")}
    >
      {isLoading ? (
        <p role="status">{translate("Loading your quotations...")}</p>
      ) : null}

      {hasError ? (
        <div className="form-feedback form-error" role="alert">
          <p>{translate("We could not load your quotations right now.")}</p>
          <Link className="btn btn-small-outline" href="/login">
            {translate("Sign in")}
          </Link>
        </div>
      ) : null}

      {!isLoading && !hasError && !quotations.length ? (
        <div className="empty-state" role="status">
          <h2>{translate("No quotations yet")}</h2>
          <p>{translate("Your quotation requests will appear here.")}</p>
          <Link href="/quotations" className="btn btn-primary">
            {translate("Request a quotation")}
          </Link>
        </div>
      ) : null}

      {!isLoading && !hasError && quotations.length ? (
        <div className="account-inquiry-list">
          {quotations.map((quotation) => {
            const status = formatStatus(quotation.status);
            const statusClass = status.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            const quotationItems = quotation.quotation_items ?? [];
            const showPricing = ["quoted", "approved"].includes(
              (quotation.status ?? "").toLowerCase(),
            );
            const quotedTotal = Number(quotation.quoted_total);

            return (
              <article
                className="page-card account-inquiry-card"
                key={quotation.quotation_id}
              >
                <div className="account-inquiry-header">
                  <div>
                    <p className="eyebrow">{translate("Quotation request")}</p>
                    <h2>
                      {translate("Reference")}: {quotation.reference}
                    </h2>
                    <small>{translate(formatDate(quotation.created_at, language))}</small>
                  </div>
                  <span className={`status-pill ${statusClass}`}>
                    {translate(status)}
                  </span>
                </div>

                {quotationItems.length ? (
                  <ul className="account-quotation-items">
                    {quotationItems.map((item, index) => (
                      <li
                        key={
                          item.quotation_item_id ??
                          `${item.item_id}-${index}`
                        }
                      >
                        <strong>{item.item_name}</strong> × {item.quantity}
                        {showPricing ? (
                          <div>
                            <span>
                              Unit price:{" "}
                              {Number(item.snapshot_unit_price) > 0
                                ? formatCurrency(Number(item.snapshot_unit_price))
                                : "Not yet priced"}
                            </span>
                            <br />
                            <span>
                              Item subtotal:{" "}
                              {Number(item.snapshot_unit_price) > 0
                                ? formatCurrency(
                                    Number(item.snapshot_unit_price) * item.quantity,
                                  )
                                : "Not yet priced"}
                            </span>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {quotation.notes ? <p>{quotation.notes}</p> : null}
                {showPricing ? (
                  <p>
                    <strong>Final quoted total:</strong>{" "}
                    {Number.isFinite(quotedTotal) && quotedTotal > 0
                      ? formatCurrency(quotedTotal)
                      : "Not yet provided"}
                  </p>
                ) : null}
                {quotation.admin_message ? (
                  <p>
                    <strong>Message from staff:</strong> {quotation.admin_message}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </AccountPanel>
  );
}
