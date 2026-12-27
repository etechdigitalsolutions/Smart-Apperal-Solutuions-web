"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AccountPanel from "@/components/account/AccountPanel";
import InquiryAttachments from "@/components/inquiries/InquiryAttachments";
import { listInquiries, type InquiryRecord } from "@/services/inquiryService";
import { useLanguage } from "@/context/LanguageContext";
import { formatStatus, getStatusClass } from "@/lib/account/status";

export default function InquiriesPage() {
  const { translate, language } = useLanguage();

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

  const locale =
    language === "si"
      ? "si-LK"
      : language === "ta"
        ? "ta-LK"
        : "en-LK";

  return (
    <AccountPanel
      title={translate("My inquiries")}
      description={translate("Review service and repair requests submitted to our team.")}
    >
      {loading ? <p role="status">{translate("Loading your inquiries...")}</p> : null}
      {error ? (
        <div className="form-feedback form-error" role="alert">
          <p>{translate(error)}</p>
          <Link className="btn btn-small-outline" href="/login">
            {translate("Sign in")}
          </Link>
        </div>
      ) : null}
      {!loading && !error && !inquiries.length ? (
        <div className="empty-state" role="status">
          <h2>{translate("No inquiries yet")}</h2>
          <p>{translate("Your service and repair requests will appear here.")}</p>
          <Link className="btn btn-primary" href="/services-repair">
            {translate("Request service")}
          </Link>
        </div>
      ) : null}
      <div className="account-inquiry-list">
        
      {inquiries.map((inquiry) => {
        const inquiryLabel = translate(
          inquiry.inquiry_type === "General"
            ? "General Enquiry"
            : inquiry.inquiry_type,
        );
        const status = inquiry.status || "Pending";
        const statusClass = getStatusClass(status);
        return (
        <article className="page-card account-inquiry-card" key={inquiry.inquiry_id}>
          <div className="account-inquiry-header">
            <div className="account-inquiry-title">
              <p className="eyebrow">{inquiryLabel}</p>

              {inquiry.model ? <h2>{inquiry.model}</h2> : null}

              <small className="account-inquiry-reference">
                {translate("Reference")}: {inquiry.reference}
              </small>

              <small>
                {new Date(inquiry.created_at).toLocaleString(locale)}
              </small>
            </div>

            <span className={`status-pill quotation-status ${statusClass}`}>
              {translate(formatStatus(status))}
            </span>
          </div>

          <p>{inquiry.message}</p>

          {inquiry.admin_notes?.trim() ? (
            <div className="account-inquiry-response">
              <h3>{translate("Team Response")}</h3>
              <p>{inquiry.admin_notes}</p>
            </div>
          ) : null}

          {inquiry.inquiry_images?.length ? (
            <InquiryAttachments images={inquiry.inquiry_images} />
          ) : null}
        </article>
        );
      })}

      </div>
    </AccountPanel>
  );
}
