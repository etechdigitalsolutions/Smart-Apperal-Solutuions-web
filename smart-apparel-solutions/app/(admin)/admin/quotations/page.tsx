"use client";

import { useEffect, useState, type FormEvent } from "react";
import AdminPanel from "@/components/admin/AdminPanel";
import { formatCurrency } from "@/lib/utils/helpers";
import {
  listQuotations,
  updateQuotation,
  type QuotationRecord,
} from "@/services/quotationService";

const STATUSES = ["Pending", "Quoted", "Approved", "Rejected"];

type QuotationDraft = {
  status: string;
  quotedTotal: string;
  adminMessage: string;
  itemPrices: Record<string, string>;
};

function createDraft(quotation: QuotationRecord): QuotationDraft {
  return {
    status: quotation.status || "Pending",
    quotedTotal:
      quotation.quoted_total != null && quotation.quoted_total > 0
        ? String(quotation.quoted_total)
        : "",
    adminMessage: quotation.admin_message || "",
    itemPrices: Object.fromEntries(
      (quotation.quotation_items ?? []).map((item, index) => [
        String(item.quotation_item_id ?? `${item.item_id}-${index}`),
        item.snapshot_unit_price != null && item.snapshot_unit_price > 0
          ? String(item.snapshot_unit_price)
          : "",
      ]),
    ),
  };
}

export default function AdminQuotationsPage() {
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, QuotationDraft>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    listQuotations()
      .then((records) => {
        if (!active) return;
        setQuotations(records);
        setDrafts(
          Object.fromEntries(
            records.map((quotation) => [
              String(quotation.quotation_id),
              createDraft(quotation),
            ]),
          ),
        );
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load quotations.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateDraft(id: string, patch: Partial<QuotationDraft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }

  async function saveQuotation(
    event: FormEvent<HTMLFormElement>,
    quotation: QuotationRecord,
  ) {
    event.preventDefault();
    const id = String(quotation.quotation_id);
    const draft = drafts[id] ?? createDraft(quotation);
    if (busyId) return;

    const items = quotation.quotation_items ?? [];
    const itemPrices = items.flatMap((item) => {
      const itemId = item.quotation_item_id;
      if (itemId == null) return [];
      const price = Number(draft.itemPrices[String(itemId)]);
      return Number.isFinite(price) &&
        price > 0 &&
        price !== Number(item.snapshot_unit_price)
        ? [{ quotation_item_id: itemId, snapshot_unit_price: price }]
        : [];
    });
    const quotedTotal = Number(draft.quotedTotal);
    const requiresPricing = ["Quoted", "Approved"].includes(draft.status);
    const allItemsPriced =
      items.length > 0 &&
      items.every((item) => {
        const itemId = item.quotation_item_id;
        if (itemId == null) return false;
        const price = Number(draft.itemPrices[String(itemId)]);
        return Number.isFinite(price) && price > 0;
      });
    if (
      requiresPricing &&
      (!Number.isFinite(quotedTotal) ||
        quotedTotal <= 0 ||
        !allItemsPriced)
    ) {
      setError(
        "Enter a positive quoted total and a positive unit price for every item before quoting or approving.",
      );
      setMessage("");
      return;
    }

    setBusyId(id);
    setError("");
    setMessage("");
    try {
      await updateQuotation({
        quotation_id: quotation.quotation_id,
        status: draft.status,
        quoted_total:
          Number.isFinite(quotedTotal) && draft.quotedTotal.trim()
            ? quotedTotal
            : undefined,
        admin_message: draft.adminMessage,
        item_prices: itemPrices,
      });
      setQuotations((current) =>
        current.map((record) =>
          record.quotation_id === quotation.quotation_id
            ? {
                ...record,
                status: draft.status,
                quoted_total:
                  Number.isFinite(quotedTotal) && draft.quotedTotal.trim()
                    ? quotedTotal
                    : record.quoted_total,
                admin_message: draft.adminMessage,
                quotation_items: record.quotation_items?.map((item) => {
                  const updatedPrice = itemPrices.find(
                    (price) =>
                      String(price.quotation_item_id) ===
                      String(item.quotation_item_id),
                  );
                  return updatedPrice
                    ? { ...item, snapshot_unit_price: updatedPrice.snapshot_unit_price }
                    : item;
                }),
              }
            : record,
        ),
      );
      setMessage(`Quotation ${quotation.reference} updated.`);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to update the quotation.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminPanel
      title="Quotations"
      description="Review customer quotation requests, set item prices, and send the final quoted total."
    >
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {message ? <p className="form-success-text" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading quotations...</p> : null}
      {!loading && !error && !quotations.length ? (
        <div className="empty-state" role="status">
          <p>No customer quotations have been submitted.</p>
        </div>
      ) : null}
      <div className="account-inquiry-list">
        {quotations.map((quotation) => {
          const id = String(quotation.quotation_id);
          const draft =
            drafts[id] ??
            createDraft(quotation);
          const items = quotation.quotation_items ?? [];
          return (
            <article className="page-card" key={id}>
              <div className="section-header">
                <div>
                  <p className="eyebrow">Quotation request</p>
                  <h2>{quotation.reference}</h2>
                  <small>
                    {quotation.created_at
                      ? new Date(quotation.created_at).toLocaleString()
                      : "Date unavailable"}
                  </small>
                </div>
                <strong>{quotation.customer_name}</strong>
              </div>
              <p>
                <a href={`mailto:${encodeURIComponent(quotation.customer_email)}`}>
                  {quotation.customer_email}
                </a>
                {" · "}
                <a href={`tel:${encodeURIComponent(quotation.customer_phone)}`}>
                  {quotation.customer_phone}
                </a>
              </p>
              {quotation.notes ? <p>{quotation.notes}</p> : null}
              <form
                className="services-inquiry-form"
                onSubmit={(event) => void saveQuotation(event, quotation)}
              >
                {items.length ? (
                  <div className="form-grid">
                    {items.map((item, index) => {
                      const itemId = String(
                        item.quotation_item_id ?? `${item.item_id}-${index}`,
                      );
                      const unitPrice = Number(draft.itemPrices[itemId]);
                      const hasPrice =
                        Number.isFinite(unitPrice) && unitPrice > 0;
                      return (
                        <div className="form-span-two" key={itemId}>
                          <p>
                            <strong>{item.item_name}</strong> × {item.quantity}
                          </p>
                          <label>
                            Unit price
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={draft.itemPrices[itemId] ?? ""}
                              onChange={(event) =>
                                updateDraft(id, {
                                  itemPrices: {
                                    ...draft.itemPrices,
                                    [itemId]: event.target.value,
                                  },
                                })
                              }
                              disabled={Boolean(busyId)}
                            />
                          </label>
                          <p>
                            Item subtotal:{" "}
                            {hasPrice
                              ? formatCurrency(unitPrice * item.quantity)
                              : "Not yet priced"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p>No items are attached to this quotation.</p>
                )}
                <div className="form-grid">
                  <label>
                    Status
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        updateDraft(id, { status: event.target.value })
                      }
                      disabled={Boolean(busyId)}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Final quoted total
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.quotedTotal}
                      onChange={(event) =>
                        updateDraft(id, { quotedTotal: event.target.value })
                      }
                      disabled={Boolean(busyId)}
                    />
                  </label>
                  <label className="form-span-two">
                    Admin message
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={draft.adminMessage}
                      onChange={(event) =>
                        updateDraft(id, { adminMessage: event.target.value })
                      }
                      disabled={Boolean(busyId)}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="btn btn-small-outline"
                  disabled={Boolean(busyId)}
                >
                  {busyId === id ? "Saving..." : "Save quotation"}
                </button>
              </form>
            </article>
          );
        })}
      </div>
    </AdminPanel>
  );
}
