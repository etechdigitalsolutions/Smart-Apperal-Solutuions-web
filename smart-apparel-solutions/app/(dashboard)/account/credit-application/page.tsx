"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, CreditCard, FileText } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { customerService } from "@/services/customerService";
import {
  getMyCreditApplications,
  submitCreditApplication,
  type CreditApplication,
} from "@/services/creditApplicationService";

type ApplicationForm = {
  requestedCreditLimit: string;
  businessName: string;
  businessRegistrationNumber: string;
  contactPerson: string;
  contactNumber: string;
  businessAddress: string;
  reason: string;
  additionalInformation: string;
};

const EMPTY_FORM: ApplicationForm = {
  requestedCreditLimit: "",
  businessName: "",
  businessRegistrationNumber: "",
  contactPerson: "",
  contactNumber: "",
  businessAddress: "",
  reason: "",
  additionalInformation: "",
};

function getString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatAmount(value: number | string, locale: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `LKR ${String(value)}`;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatStatus(status: string): string {
  return status.replace(/[_-]/g, " ");
}

function CreditApplicationDetails({
  application,
  locale,
  translate,
}: {
  application: CreditApplication;
  locale: string;
  translate: (value: string) => string;
}) {
  const statusClass = application.status.toLowerCase().replace(/\s+/g, "-");

  return (
    <article className="credit-application-record">
      <div className="credit-application-record-heading">
        <div>
          <p className="eyebrow">
            {translate("Application submitted")} ·{" "}
            {new Date(application.created_at).toLocaleDateString(locale)}
          </p>
          <h3>{formatAmount(application.requested_credit_limit, locale)}</h3>
        </div>
        <span
          className={`account-inquiry-status status-${statusClass}`}
          role="status"
        >
          {translate(formatStatus(application.status))}
        </span>
      </div>
      <dl className="credit-application-details">
        <div>
          <dt>{translate("Contact person")}</dt>
          <dd>{application.contact_person}</dd>
        </div>
        <div>
          <dt>{translate("Contact number")}</dt>
          <dd>{application.contact_number}</dd>
        </div>
        <div>
          <dt>{translate("Email address")}</dt>
          <dd>{application.email}</dd>
        </div>
        {application.business_name ? (
          <div>
            <dt>{translate("Business / company name")}</dt>
            <dd>{application.business_name}</dd>
          </div>
        ) : null}
        {application.business_registration_number ? (
          <div>
            <dt>{translate("Business registration number")}</dt>
            <dd>{application.business_registration_number}</dd>
          </div>
        ) : null}
        <div className="credit-application-details-wide">
          <dt>{translate("Business address")}</dt>
          <dd>{application.business_address}</dd>
        </div>
        <div className="credit-application-details-wide">
          <dt>{translate("Reason for requesting credit")}</dt>
          <dd>{application.reason}</dd>
        </div>
        {application.additional_information ? (
          <div className="credit-application-details-wide">
            <dt>{translate("Additional information")}</dt>
            <dd>{application.additional_information}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}

export default function CreditApplicationPage() {
  const { user } = useAuth();
  const { translate, language } = useLanguage();
  const { showToast } = useToast();
  const [form, setForm] = useState<ApplicationForm>({
    ...EMPTY_FORM,
    contactPerson: user?.name ?? "",
  });
  const [applications, setApplications] = useState<CreditApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [prefillNotice, setPrefillNotice] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const locale =
    language === "si" ? "si-LK" : language === "ta" ? "ta-LK" : "en-LK";
  const activeApplication = useMemo(
    () =>
      applications.find(
        (application) =>
          application.status === "Pending" ||
          application.status === "Under Review",
      ),
    [applications],
  );

  useEffect(() => {
    let active = true;
    getMyCreditApplications()
      .then((records) => {
        if (active) setApplications(records);
      })
      .catch(() => {
        if (active) {
          setError("Unable to load your credit applications right now.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      customerService.getProfile(),
      customerService.getAddresses(),
    ]).then(([profileResult, addressResult]) => {
      if (!active) return;

      let failedToLoadDetails = false;
      if (
        profileResult.status === "fulfilled" &&
        profileResult.value.success &&
        Array.isArray(profileResult.value.data)
      ) {
        const profile = profileResult.value.data[0] ?? {};
        setForm((current) => ({
          ...current,
          contactPerson:
            getString(profile.full_name) ||
            user?.name ||
            current.contactPerson,
          contactNumber: getString(profile.phone) || current.contactNumber,
        }));
      } else {
        failedToLoadDetails = true;
      }

      if (
        addressResult.status === "fulfilled" &&
        addressResult.value.success &&
        Array.isArray(addressResult.value.data)
      ) {
        const addresses = addressResult.value.data;
        const savedAddress =
          addresses.find((address) => address.is_default === true) ??
          addresses[0];
        if (savedAddress) {
          const businessAddress = [
            savedAddress.address_line_1,
            savedAddress.address_line_2,
            savedAddress.city,
            savedAddress.postcode,
            savedAddress.country_code,
          ]
            .map(getString)
            .filter(Boolean)
            .join(", ");
          if (businessAddress) {
            setForm((current) => ({
              ...current,
              businessAddress: current.businessAddress || businessAddress,
              contactNumber:
                current.contactNumber ||
                getString(savedAddress.phone),
            }));
          }
        }
      } else {
        failedToLoadDetails = true;
      }

      if (failedToLoadDetails) {
        setPrefillNotice(
          "Some saved profile details could not be loaded. You can enter them below.",
        );
      }
    });

    return () => {
      active = false;
    };
  }, [user?.name]);

  function updateField<K extends keyof ApplicationForm>(
    key: K,
    value: ApplicationForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setSuccessMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || activeApplication || isLoading) return;

    const amountText = form.requestedCreditLimit.trim();
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
      setError("Enter a credit limit greater than zero with up to two decimals.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccessMessage("");
    try {
      const application = await submitCreditApplication({
        requestedCreditLimit: Number(amountText),
        businessName: form.businessName,
        businessRegistrationNumber: form.businessRegistrationNumber,
        contactPerson: form.contactPerson,
        contactNumber: form.contactNumber,
        businessAddress: form.businessAddress,
        reason: form.reason,
        additionalInformation: form.additionalInformation,
      });
      setApplications((current) => [
        application,
        ...current.filter(
          (existing) => existing.application_id !== application.application_id,
        ),
      ]);
      setSuccessMessage("Your credit application was submitted successfully.");
      showToast(
        translate("Your credit application was submitted successfully."),
        "success",
      );
    } catch (submitError) {
      const message =
        submitError instanceof ApiError && submitError.status === 409
          ? submitError.message
          : submitError instanceof ApiError
            ? submitError.message
            : "Unable to submit your application right now. Please try again.";
      setError(message);
      showToast(translate(message), "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccountPanel
      title={translate("Credit application")}
      description={translate(
        "Request a business credit facility and track the review status of your application.",
      )}
    >
      {successMessage ? (
        <div className="form-feedback form-success" role="status">
          <CheckCircle2 size={18} aria-hidden />
          <p>{translate(successMessage)}</p>
        </div>
      ) : null}

      {prefillNotice ? (
        <p className="form-feedback" role="status">
          {translate(prefillNotice)}
        </p>
      ) : null}

      {activeApplication ? (
        <div className="form-feedback" role="status">
          <p>
            {translate(
              "You already have an application awaiting review. You can submit another after it has been reviewed.",
            )}
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="form-feedback form-error" role="alert">
          {translate(error)}
        </p>
      ) : null}

      {!activeApplication ? (
        <form
          className="account-card account-form credit-application-form"
          onSubmit={handleSubmit}
        >
          <div className="account-section-heading">
            <div>
              <p className="eyebrow">{translate("Customer request")}</p>
              <h2>{translate("Business credit application")}</h2>
            </div>
            <CreditCard size={24} aria-hidden className="credit-application-icon" />
          </div>

          <div className="account-form-grid">
            <label htmlFor="credit-limit">
              {translate("Requested credit limit (LKR)")} *
              <input
                id="credit-limit"
                name="requestedCreditLimit"
                type="number"
                inputMode="decimal"
                min="0.01"
                max="9999999999.99"
                step="0.01"
                value={form.requestedCreditLimit}
                onChange={(event) =>
                  updateField("requestedCreditLimit", event.target.value)
                }
                required
              />
            </label>

            <label htmlFor="credit-company">
              {translate("Business / company name")}
              <input
                id="credit-company"
                name="businessName"
                autoComplete="organization"
                maxLength={160}
                value={form.businessName}
                onChange={(event) =>
                  updateField("businessName", event.target.value)
                }
              />
            </label>

            <label htmlFor="credit-registration">
              {translate("Business registration number")}
              <input
                id="credit-registration"
                name="businessRegistrationNumber"
                maxLength={80}
                value={form.businessRegistrationNumber}
                onChange={(event) =>
                  updateField("businessRegistrationNumber", event.target.value)
                }
              />
            </label>

            <label htmlFor="credit-contact-person">
              {translate("Contact person")} *
              <input
                id="credit-contact-person"
                name="contactPerson"
                autoComplete="name"
                minLength={2}
                maxLength={120}
                value={form.contactPerson}
                onChange={(event) =>
                  updateField("contactPerson", event.target.value)
                }
                required
              />
            </label>

            <label htmlFor="credit-contact-number">
              {translate("Contact number")} *
              <input
                id="credit-contact-number"
                name="contactNumber"
                type="tel"
                autoComplete="tel"
                maxLength={32}
                value={form.contactNumber}
                onChange={(event) =>
                  updateField("contactNumber", event.target.value)
                }
                required
              />
            </label>

            <label htmlFor="credit-email">
              {translate("Email address")} *
              <input
                id="credit-email"
                name="email"
                type="email"
                autoComplete="email"
                value={user?.email ?? ""}
                readOnly
                required
              />
            </label>

            <label
              htmlFor="credit-address"
              className="credit-application-field-wide"
            >
              {translate("Business address")} *
              <textarea
                id="credit-address"
                name="businessAddress"
                autoComplete="street-address"
                minLength={8}
                maxLength={500}
                rows={3}
                value={form.businessAddress}
                onChange={(event) =>
                  updateField("businessAddress", event.target.value)
                }
                required
              />
            </label>

            <label
              htmlFor="credit-reason"
              className="credit-application-field-wide"
            >
              {translate("Reason for requesting credit")} *
              <textarea
                id="credit-reason"
                name="reason"
                minLength={10}
                maxLength={2000}
                rows={4}
                value={form.reason}
                onChange={(event) => updateField("reason", event.target.value)}
                required
              />
            </label>

            <label
              htmlFor="credit-additional"
              className="credit-application-field-wide"
            >
              {translate("Additional information")}
              <textarea
                id="credit-additional"
                name="additionalInformation"
                maxLength={3000}
                rows={3}
                value={form.additionalInformation}
                onChange={(event) =>
                  updateField("additionalInformation", event.target.value)
                }
              />
            </label>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading || isSubmitting || Boolean(activeApplication)}
          >
            {isSubmitting
              ? translate("Submitting application...")
              : translate("Submit credit application")}
          </button>
        </form>
      ) : null}

      <section className="account-card credit-application-history">
        <div className="account-section-heading">
          <div>
            <p className="eyebrow">{translate("Application history")}</p>
            <h2>{translate("Your credit applications")}</h2>
          </div>
          <FileText size={22} aria-hidden className="credit-application-icon" />
        </div>

        {isLoading ? (
          <p role="status">{translate("Loading your applications...")}</p>
        ) : applications.length ? (
          <div className="credit-application-list">
            {applications.map((application) => (
              <CreditApplicationDetails
                key={application.application_id}
                application={application}
                locale={locale}
                translate={translate}
              />
            ))}
          </div>
        ) : error ? (
          <p>{translate("Your applications could not be loaded.")}</p>
        ) : (
          <div className="compact-empty" role="status">
            <FileText size={22} aria-hidden />
            <p>{translate("You have not submitted a credit application yet.")}</p>
          </div>
        )}
      </section>
    </AccountPanel>
  );
}
