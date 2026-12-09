"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AccountPanel from "@/components/account/AccountPanel";
import InquiryAttachments from "@/components/inquiries/InquiryAttachments";
import { listInquiries, type InquiryRecord } from "@/services/inquiryService";

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listInquiries()
      .then((records) => {
        if (active) setInquiries(records);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load your inquiries.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <AccountPanel title="My inquiries" description="Review service and repair requests submitted to our team.">
      {loading ? <p role="status">Loading your inquiries...</p> : null}
      {error ? (
        <div className="form-feedback form-error" role="alert">
          <p>{error}</p>
          <Link className="btn btn-small-outline" href="/login">Sign in</Link>
        </div>
      ) : null}
      {!loading && !error && !inquiries.length ? (
        <div className="empty-state" role="status">
          <h2>No inquiries yet</h2>
          <p>Your service and repair requests will appear here.</p>
          <Link className="btn btn-primary" href="/services-repair">Request service</Link>
        </div>
      ) : null}
      <div className="account-inquiry-list">
        {inquiries.map((inquiry) => (
          <article className="page-card" key={inquiry.inquiry_id}>
            <div className="section-header">
              <div>
                <p className="eyebrow">{inquiry.inquiry_type}</p>
                <h2>{inquiry.reference}</h2>
                <small>{new Date(inquiry.created_at).toLocaleString()}</small>
              </div>
              <strong>{inquiry.status || "Pending"}</strong>
            </div>
            {inquiry.model ? <p><strong>Machine / model:</strong> {inquiry.model}</p> : null}
            <p>{inquiry.message}</p>
            <InquiryAttachments images={inquiry.inquiry_images} />
          </article>
        ))}
      </div>
    </AccountPanel>
  );
}
