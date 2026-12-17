
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/context/LanguageContext";

export default function MahamuPage() {
  const { translate } = useLanguage();

  const [status, setStatus] = useState<"success" | "error" | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("error");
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

            <div className="form-grid">
              <label>
                {translate("Name")}
                <input
                  required
                  placeholder={translate("Your name")}
                  maxLength={100}
                />
              </label>

              <label>
                {translate("Phone")}
                <input
                  required
                  type="tel"
                  placeholder="07x xxx xxxx"
                  maxLength={25}
                />
              </label>

              <label className="form-span-two">
                {translate("Email")}
                <input
                  required
                  type="email"
                  placeholder="you@example.com"
                  maxLength={254}
                />
              </label>

              <label className="form-span-two">
                {translate("Workshop requirements")}
                <textarea
                  required
                  placeholder={translate(
                    "Tell us about your workshop, production needs and the equipment you are looking for."
                  )}
                  maxLength={2000}
                />
              </label>
            </div>

            <button
              className="btn btn-primary"
              type="submit"
            >
              {translate("Submit inquiry")}
            </button>

            {status === "error" && (
              <div className="form-feedback form-error" role="alert">
                {translate(
                  "Inquiry submission is unavailable because no backend endpoint is implemented. Please contact our team using the contact page."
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
