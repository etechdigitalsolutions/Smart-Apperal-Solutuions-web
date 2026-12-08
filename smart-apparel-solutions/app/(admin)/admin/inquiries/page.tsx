"use client";

import { useEffect, useState, type FormEvent } from "react";
import AdminPanel from "@/components/admin/AdminPanel";
import InquiryAttachments from "@/components/inquiries/InquiryAttachments";
import { listInquiries, updateInquiry, type InquiryRecord } from "@/services/inquiryService";

const STATUSES = ["Pending", "In Progress", "Completed", "Rejected"];

type InquiryDraft = { status: string; admin_notes: string };

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, InquiryDraft>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    listInquiries()
      .then((records) => {
        if (!active) return;
        setInquiries(records);
        setDrafts(Object.fromEntries(records.map((record) => [
          String(record.inquiry_id),
          {
            status: record.status || "Pending",
            admin_notes: record.admin_notes || "",
          },
        ])));
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load inquiries.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function saveInquiry(event: FormEvent<HTMLFormElement>, record: InquiryRecord) {
    event.preventDefault();
    const key = String(record.inquiry_id);
    if (busyId) return;
    setBusyId(key);
    setError("");
    setMessage("");
    try {
      const updated = await updateInquiry(record.inquiry_id, drafts[key]);
      setInquiries((current) => current.map((item) =>
        item.inquiry_id === updated.inquiry_id ? updated : item,
      ));
      setMessage(`Inquiry ${record.reference} updated.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update inquiry.");
    } finally {
      setBusyId(null);
    }
  }

  function updateDraft(id: string, patch: Partial<InquiryDraft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }

  return (
    <AdminPanel
      title="Service inquiries"
      description="Review service and repair requests, view customer attachments, and update follow-up status."
    >
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {message ? <p className="form-success-text" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading inquiries...</p> : null}
      {!loading && !error && !inquiries.length ? (
        <div className="empty-state"><p>No customer inquiries have been submitted.</p></div>
      ) : null}
      <div className="account-inquiry-list">
        {inquiries.map((inquiry) => {
          const key = String(inquiry.inquiry_id);
          const draft = drafts[key] || { status: inquiry.status || "Pending", admin_notes: inquiry.admin_notes || "" };
          return (
            <article className="page-card" key={key}>
              <div className="section-header">
                <div>
                  <p className="eyebrow">{inquiry.inquiry_type}</p>
                  <h2>{inquiry.reference}</h2>
                  <small>{new Date(inquiry.created_at).toLocaleString()}</small>
                </div>
                <strong>{inquiry.customer_name}</strong>
              </div>
              <p>
                <a href={`mailto:${encodeURIComponent(inquiry.customer_email)}`}>{inquiry.customer_email}</a>
                {" · "}
                <a href={`tel:${encodeURIComponent(inquiry.customer_phone)}`}>{inquiry.customer_phone}</a>
              </p>
              {inquiry.model ? <p><strong>Machine / model:</strong> {inquiry.model}</p> : null}
              <p>{inquiry.message}</p>
              <InquiryAttachments images={inquiry.inquiry_images} />
              <form className="services-inquiry-form" onSubmit={(event) => void saveInquiry(event, inquiry)}>
                <div className="form-grid">
                  <label>
                    Status
                    <select
                      value={draft.status}
                      onChange={(event) => updateDraft(key, { status: event.target.value })}
                      disabled={Boolean(busyId)}
                    >
                      {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </label>
                  <label className="form-span-two">
                    Staff notes
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={draft.admin_notes}
                      onChange={(event) => updateDraft(key, { admin_notes: event.target.value })}
                      disabled={Boolean(busyId)}
                    />
                  </label>
                </div>
                <button type="submit" className="btn btn-small-outline" disabled={Boolean(busyId)}>
                  {busyId === key ? "Saving..." : "Save status and notes"}
                </button>
              </form>
            </article>
          );
        })}
      </div>
    </AdminPanel>
  );
}
