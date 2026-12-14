"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AccountPanel from "@/components/account/AccountPanel";
import {
  listQuotations,
  type QuotationRecord,
} from "@/services/quotationService";

function formatDate(value?: string): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function formatStatus(status?: string): string {
  if (!status) return "Pending";
  return status.replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function QuotationHistoryPage() {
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
      title="My quotations"
      description="View quotation requests and their current status."
    >
      {isLoading ? <p role="status">Loading your quotations...</p> : null}
      {hasError ? (
        <div className="form-feedback form-error" role="alert">
          <p>We could not load your quotations right now.</p>
          <Link className="btn btn-small-outline" href="/login">
            Sign in
          </Link>
        </div>
      ) : null}
      {!isLoading && !hasError && !quotations.length ? (
        <div className="empty-state" role="status">
          <h2>No quotations yet</h2>
          <p>Your quotation requests will appear here.</p>
          <Link href="/quotations" className="btn btn-primary">
            Request a quotation
          </Link>
        </div>
      ) : null}
      {!isLoading && !hasError && quotations.length ? (
        <div className="account-inquiry-list">
          {quotations.map((quotation) => {
            const status = formatStatus(quotation.status);
            const statusClass = status.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            const quotationItems = quotation.quotation_items ?? [];

            return (
              <article
                className="page-card account-inquiry-card"
                key={quotation.quotation_id}
              >
                <div className="account-inquiry-header">
                  <div>
                    <p className="eyebrow">Quotation request</p>
                    <h2>Reference: {quotation.reference}</h2>
                    <small>{formatDate(quotation.created_at)}</small>
                  </div>
                  <span className={`status-pill ${statusClass}`}>{status}</span>
                </div>
                {quotationItems.length ? (
                  <ul>
                    {quotationItems.map((item, index) => (
                      <li
                        key={
                          item.quotation_item_id ??
                          `${item.item_id}-${index}`
                        }
                      >
                        {item.item_name} × {item.quantity}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {quotation.notes ? <p>{quotation.notes}</p> : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </AccountPanel>
  );
}
