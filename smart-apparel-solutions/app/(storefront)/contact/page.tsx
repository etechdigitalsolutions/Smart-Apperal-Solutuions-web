"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import config from "@/config";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import { submitServiceInquiry } from "@/services/inquiryService";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function ContactPage() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const { user, isHydrated } = useAuth();
  const [submissionError, setSubmissionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const referenceRef = useRef<string | null>(null);
  const customerSignedIn = isHydrated && user?.role === "customer";

  function createReference(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const random = crypto.randomUUID().replace(/-/g, "").toUpperCase();
    return `INQ-${date}-${random}`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmissionError("");
    setSuccessMessage("");
    if (!customerSignedIn) {
      const message =
        "Sign in with a customer account before sending an enquiry.";

      setSubmissionError(message);
      showToast(translate(message), "error");
      return;
    }

    const form = event.currentTarget;
    const fields = new FormData(form);
    if (!referenceRef.current) referenceRef.current = createReference();
    setIsSubmitting(true);
    try {
      await submitServiceInquiry({
        inquiryType: "General",
        reference: referenceRef.current,
        name: String(fields.get("name") ?? "").trim(),
        email: String(fields.get("email") ?? "").trim(),
        phone: String(fields.get("phone") ?? "").trim(),
        model: "",
        message: String(fields.get("message") ?? "").trim(),
        images: [],
      });
      form.reset();
      referenceRef.current = null;

      setSuccessMessage(
        "Your enquiry has been sent. Our team will contact you soon."
      );

      showToast(
        translate("Your enquiry has been sent successfully."),
        "success",
      );
      } catch (error) {
        let message: string;

        if (error instanceof ApiError && error.status === 401) {
          message =
            "Your sign-in has expired. Sign in again, then retry your enquiry.";
        } else if (error instanceof ApiError && error.status === 403) {
          message =
            "A customer account is required to send an enquiry.";
        } else {
          message =
            error instanceof Error
              ? error.message
              : "Unable to send your enquiry. Please try again.";
        }

        setSubmissionError(message);
        showToast(translate(message), "error");
      } finally {
        setIsSubmitting(false);
      }
  }

  return (
    <main className="page-shell">
      <div className="container">
        <Link href="/" className="link-arrow account-back-home">
          ← {translate("Back to Home")}
        </Link>

        <div className="page-heading">
          <p className="eyebrow">
            {translate("Talk to a machine specialist")}
          </p>
          <h1>
            {translate("Let us help you build the right setup")}
          </h1>
          <p>
            {translate(
              "Tell us what you make and we will help you choose equipment, accessories and after-sales support."
            )}
          </p>
        </div>

        <div className="contact-layout">
          <form className="page-card contact-form" onSubmit={handleSubmit}>
            {!isHydrated ? (
              <p role="status">
                {translate("Checking your sign-in...")}
              </p>
            ) : null}

            {isHydrated && !customerSignedIn ? (
            <div className="form-feedback form-error guest-warning" role="status">
              <p>
                {translate(
                  "Sign in with a customer account to send an enquiry. Guest submissions are not enabled."
                )}
              </p>

              <Link
                className="btn btn-small-outline guest-warning-button"
                href="/login?returnTo=%2Fcontact"
              >
                {translate("Sign in")}
              </Link>
            </div>
          ) : null}

            <div className="form-grid">
              <label>
                {translate("Name")}
                <input
                  required
                  name="name"
                  placeholder={translate("Your name")}
                  autoComplete="name"
                  maxLength={120}
                />
              </label>

              <label>
                {translate("Phone")}
                <input
                  required
                  name="phone"
                  type="tel"
                  placeholder="07x xxx xxxx"
                  autoComplete="tel"
                  maxLength={32}
                />
              </label>

              <label className="form-span-two">
                {translate("Email")}
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  autoComplete="email"
                  maxLength={254}
                />
              </label>

              <label className="form-span-two">
                {translate("How can we help?")}
                <textarea
                  required
                  name="message"
                  placeholder={translate(
                    "Machine, spare part, service or quotation question"
                  )}
                  minLength={10}
                  maxLength={5000}
                />
              </label>
            </div>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={!customerSignedIn || isSubmitting}
            >
              {isSubmitting
                ? translate("Sending enquiry...")
                : translate("Send enquiry")}
            </button>

            {submissionError ? (
              <div className="form-feedback form-error" role="alert">
                {translate(submissionError)}
              </div>
            ) : null}

            {successMessage ? (
            <div className="form-feedback form-success" role="status">
              <p>{translate(successMessage)}</p>

              {customerSignedIn && (
                <Link
                  href="/account/inquiries"
                  className="link-arrow"
                >
                  {translate("View My Inquiries")} →
                </Link>
              )}
            </div>
          ) : null}
          </form>

          <aside className="page-card contact-aside">
            <p className="eyebrow">
              {translate("Direct contact")}
            </p>
            <h2>{translate("Smart Apparel Solutions")}</h2>
            <p>{config.address}</p>
            <p><strong>{config.phone}</strong></p>
            <p>{config.email}</p>

            <Link href="/services-repair" className="link-arrow">
              {translate("View service support")}
            </Link>

            <a
              href={config.whatsappUrl}
              className="btn btn-secondary whatsapp-action"
            >
              <Image
                src="/images/social/whatsapp.png"
                alt=""
                width={18}
                height={18}
              />
              {translate("Message on WhatsApp")}
            </a>
          </aside>
        </div>
      </div>
    </main>
  );
}
