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
        <article className="page-card account-inquiry-card" key={inquiry.inquiry_id}>
          <div className="account-inquiry-header">
            <div className="account-inquiry-title">
              <p className="eyebrow">{inquiry.inquiry_type}</p>

              <h2>{inquiry.model || inquiry.inquiry_type}</h2>

              <small className="account-inquiry-reference">
                Reference: {inquiry.reference}
              </small>

              <small>
                {new Date(inquiry.created_at).toLocaleString()}
              </small>
            </div>

            <span className={`account-inquiry-status status-${(inquiry.status || "Pending").toLowerCase()}`}>
              {inquiry.status || "Pending"}
            </span>
          </div>

          <p>{inquiry.message}</p>

          <InquiryAttachments images={inquiry.inquiry_images} />
        </article>
      ))}

      </div>
    </AccountPanel>
  );
}
