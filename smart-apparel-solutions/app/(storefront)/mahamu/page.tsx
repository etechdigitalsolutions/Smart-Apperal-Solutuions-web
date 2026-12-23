
"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { submitMahamuWorkshopInquiry } from "@/services/inquiryService";

export default function MahamuPage() {
  const { translate } = useLanguage();
  const { user, isHydrated } = useAuth();
  const customerSignedIn = isHydrated && user?.role === "customer";

  const [status, setStatus] = useState<"success" | "error" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const submittingRef = useRef(false);
  const referenceRef = useRef<string | null>(null);

  function createReference(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const random = crypto.randomUUID().replace(/-/g, "").toUpperCase();
    return `INQ-${date}-${random}`;
  }

  function validateFields(fields: FormData): Record<string, string> {
    const name = String(fields.get("name") ?? "").trim();
    const phone = String(fields.get("phone") ?? "").trim();
    const email = String(fields.get("email") ?? "").trim();
    const message = String(fields.get("message") ?? "").trim();
    const errors: Record<string, string> = {};
    const phoneDigits = phone.match(/\d/g)?.length ?? 0;

    if (name.length < 2 || name.length > 100) {
      errors.name = "Enter your name (2 to 100 characters).";
    }
    if (
      phone.length > 25 ||
      phoneDigits < 7 ||
      phoneDigits > 15 ||
      !/^[+0-9\s().-]+$/.test(phone)
    ) {
      errors.phone = "Enter a valid phone number.";
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid email address.";
    }
    if (!message || message.length > 2000) {
      errors.message =
        "Workshop requirements must be between 1 and 2,000 characters.";
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    setStatus(null);
    setSubmissionError("");
    setNeedsSignIn(false);

    if (!customerSignedIn) {
      setSubmissionError(
        "Sign in with a customer account to submit a workshop inquiry.",
      );
      setNeedsSignIn(true);
      setStatus("error");
      return;
    }

    const form = event.currentTarget;
    const fields = new FormData(form);
    const errors = validateFields(fields);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    if (!referenceRef.current) referenceRef.current = createReference();
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await submitMahamuWorkshopInquiry({
        reference: referenceRef.current,
        name: String(fields.get("name") ?? "").trim(),
        phone: String(fields.get("phone") ?? "").trim(),
        email: String(fields.get("email") ?? "").trim(),
        message: String(fields.get("message") ?? "").trim(),
      });
      form.reset();
      referenceRef.current = null;
      setFieldErrors({});
      setStatus("success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setNeedsSignIn(true);
        setSubmissionError(
          "Your sign-in has expired. Sign in again, then retry your inquiry.",
        );
      } else if (error instanceof ApiError && error.status === 403) {
        setNeedsSignIn(true);
        setSubmissionError(
          "A customer account is required to submit a workshop inquiry.",
        );
      } else {
        setSubmissionError(
          error instanceof Error
            ? error.message
            : "Unable to submit your inquiry. Please try again.",
        );
      }
      setStatus("error");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setStatus(null);
    setSubmissionError("");
    setNeedsSignIn(false);
  }

  return (
    <main className="page-shell">
      <div className="container">
        <Link href="/" className="link-arrow account-back-home">
          ← {translate("Back to Home")}
        </Link>

        <div className="page-heading">
          <p className="eyebrow">
            {translate("For growing workshops")}
          </p>
          <h1>
            {translate("Mahamu: build your production line with confidence")}
          </h1>
          <p>
            {translate(
              "Get practical guidance for choosing machines, planning operations and improving output without overbuying equipment."
            )}
          </p>
        </div>

        <div className="contact-layout">
          <form
            className="page-card contact-form"
            onSubmit={handleSubmit}
          >
            <h2>{translate("Tell us about your workshop")}</h2>
            <p>
              {translate(
                "Share your requirements and our team can help you plan your production setup."
              )}
            </p>

            {!isHydrated && (
              <p role="status">{translate("Checking your sign-in...")}</p>
            )}

            {isHydrated && !customerSignedIn && (
              <div className="form-feedback form-error guest-warning" role="status">
                <p>
                  {translate(
                    "Sign in with a customer account to submit a workshop inquiry.",
                  )}
                </p>
                <Link
                  className="btn btn-small-outline guest-warning-button"
                  href="/login?returnTo=%2Fmahamu"
                >
                  {translate("Sign in")}
                </Link>
              </div>
            )}

            <div className="form-grid">
              <label>
                {translate("Name")}
                <input
                  required
                  name="name"
                  placeholder={translate("Your name")}
                  autoComplete="name"
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "mahamu-name-error" : undefined}
                  onChange={() => clearFieldError("name")}
                />
                {fieldErrors.name && (
                  <small id="mahamu-name-error" role="alert">
                    {translate(fieldErrors.name)}
                  </small>
                )}
              </label>

              <label>
                {translate("Phone")}
                <input
                  required
                  name="phone"
                  type="tel"
                  placeholder="07x xxx xxxx"
                  autoComplete="tel"
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "mahamu-phone-error" : undefined}
                  onChange={() => clearFieldError("phone")}
                />
                {fieldErrors.phone && (
                  <small id="mahamu-phone-error" role="alert">
                    {translate(fieldErrors.phone)}
                  </small>
                )}
              </label>

              <label className="form-span-two">
                {translate("Email")}
                <input
                  required
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  maxLength={254}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "mahamu-email-error" : undefined}
                  onChange={() => clearFieldError("email")}
                />
                {fieldErrors.email && (
                  <small id="mahamu-email-error" role="alert">
                    {translate(fieldErrors.email)}
                  </small>
                )}
              </label>

              <label className="form-span-two">
                {translate("Workshop requirements")}
                <textarea
                  required
                  name="message"
                  placeholder={translate(
                    "Tell us about your workshop, production needs and the equipment you are looking for."
                  )}
                  maxLength={2000}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={fieldErrors.message ? "mahamu-message-error" : undefined}
                  onChange={() => clearFieldError("message")}
                />
                {fieldErrors.message && (
                  <small id="mahamu-message-error" role="alert">
                    {translate(fieldErrors.message)}
                  </small>
                )}
              </label>
            </div>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={!customerSignedIn || isSubmitting}
            >
              {isSubmitting
                ? translate("Submitting inquiry...")
                : translate("Submit inquiry")}
            </button>

            {status === "error" && (
              <div className="form-feedback form-error" role="alert">
                {translate(submissionError)}
                {needsSignIn && (
                  <p>
                    <Link href="/login?returnTo=%2Fmahamu">
                      {translate("Sign in")}
                    </Link>
                  </p>
                )}
              </div>
            )}

            {status === "success" && (
              <div className="form-feedback form-success" role="status">
                {translate(
                  "Your workshop inquiry has been sent. Our team will contact you soon.",
                )}
              </div>
            )}
          </form>

          <aside className="page-card contact-aside">
            <p className="eyebrow">
              {translate("How Mahamu helps")}
            </p>
            <h2>{translate("Plan your production line")}</h2>

            <div className="feature-list">
              <div>
                <strong>
                  {translate("01. Map the operation")}
                </strong>
                <p>
                  {translate(
                    "We identify each seam, finish and material in your workflow."
                  )}
                </p>
              </div>

              <div>
                <strong>
                  {translate("02. Match the machine")}
                </strong>
                <p>
                  {translate(
                    "Compare speed, stitch type, fabric handling and service availability."
                  )}
                </p>
              </div>

              <div>
                <strong>
                  {translate("03. Plan the next step")}
                </strong>
                <p>
                  {translate(
                    "Start with what your workshop needs today and expand with a clear path."
                  )}
                </p>
              </div>
            </div>

            <Link href="/contact" className="link-arrow">
              {translate("Contact our team")}
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
