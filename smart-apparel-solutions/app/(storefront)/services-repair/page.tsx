"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import {
  Wrench,
  Settings2,
  ClipboardCheck,
  PackageCheck,
  ArrowRight,
  Headset,
} from "lucide-react";
import ManagedImage from "@/components/ui/ManagedImage";
import { ApiError } from "@/lib/api/client";
import { listImages } from "@/services/imageService";
import { submitServiceInquiry } from "@/services/inquiryService";
import type { ImageRecord } from "@/types/images";
import { useToast } from "@/context/ToastContext";

type SelectedImage = { file: File; previewUrl: string };
const MAX_INQUIRY_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const services = [
  {
    number: "01",
    title: "Installation & Setup",
    description:
      "Get your machine positioned, assembled and ready for the first production run.",
    icon: Settings2,
    tag: "Machine setup",
  },
  {
    number: "02",
    title: "Preventive Maintenance",
    description:
      "Reduce interruptions with scheduled checks, adjustments and consumable guidance.",
    icon: ClipboardCheck,
    tag: "Keep machines running",
  },
  {
    number: "03",
    title: "Repair Support",
    description:
      "Share the symptoms and our team will help identify the next sensible step.",
    icon: Wrench,
    tag: "Technical assistance",
  },
  {
    number: "04",
    title: "Genuine Spare Parts",
    description:
      "Source the right needles, feet, motors and replacement parts for your machine.",
    icon: PackageCheck,
    tag: "Parts & accessories",
  },
];

export default function ServicesRepairPage() {
  const { user, isHydrated } = useAuth();
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const [attachments, setAttachments] = useState<SelectedImage[]>([]);
  const [imageError, setImageError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const [model, setModel] = useState("");
  const [message, setMessage] = useState("");
  const [serviceImages, setServiceImages] = useState<ImageRecord[]>([]);
  const referenceRef = useRef<string | null>(null);
  const previewUrlsRef = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    listImages({ category: "homepage", perPage: 100 })
      .then((records) => {
        if (active) setServiceImages(records);
      })
      .catch((error: unknown) => {
        console.error(
          error instanceof Error
            ? error.message
            : "Unable to load service images."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current.clear();
    },
    []
  );

  function handleImages(event: ChangeEvent<HTMLInputElement>) {
    setImageError("");
    const files = Array.from(event.target.files ?? []);
    event.currentTarget.value = "";

    if (attachments.length + files.length > MAX_INQUIRY_IMAGES) {
      const message = "You can attach up to 5 images.";

      setImageError(translate(message));
      showToast(translate(message), "error");
      return;
    }

    if (files.some((file) => !ALLOWED_IMAGE_TYPES.has(file.type))) {
      const message = "Use JPEG, PNG, or WebP images.";

      setImageError(translate(message));
      showToast(translate(message), "error");
      return;
    }

    if (files.some((file) => file.size < 1 || file.size > MAX_IMAGE_SIZE)) {
      const message = "Each image must be between 1 byte and 5 MB.";

      setImageError(translate(message));
      showToast(translate(message), "error");
      return;
    }

    const additions = files.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return { file, previewUrl };
    });

    setAttachments((current) => [...current, ...additions]);
    setSubmitError("");
    setSuccessMessage("");
  }

  function removeAttachment(index: number) {
    const attachment = attachments[index];

    if (attachment) {
      URL.revokeObjectURL(attachment.previewUrl);
      previewUrlsRef.current.delete(attachment.previewUrl);
    }

    setAttachments((current) =>
      current.filter((_, currentIndex) => currentIndex !== index)
    );
  }

  function validateFields(): Record<string, string> {
    const errors: Record<string, string> = {};
    const trimmedName = nameValue.trim();
    const trimmedEmail = emailValue.trim();
    const trimmedPhone = phone.trim();
    const trimmedModel = model.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.name = translate("Enter your name (2 to 120 characters).");
    }

    if (
      trimmedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      errors.email = translate("Enter a valid email address.");
    }

    if (!/^07[0-9]{8}$/.test(trimmedPhone)) {
      errors.phone = translate("Please enter a valid phone number.");
    }

    if (trimmedModel.length > 120) {
      errors.model = translate(
        "Machine or product model must be 120 characters or fewer."
      );
    }

    if (trimmedMessage.length < 10 || trimmedMessage.length > 5000) {
      errors.message = translate(
        "Describe the issue in 10 to 5,000 characters."
      );
    }

    return errors;
  }

  function createReference(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const random = crypto.randomUUID().replace(/-/g, "").toUpperCase();
    return `INQ-${date}-${random}`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitError("");
    setSuccessMessage("");

    if (!isHydrated || user?.role !== "customer") {
      const message =
        "Sign in with a customer account before submitting an inquiry.";

      setSubmitError(translate(message));
      showToast(translate(message), "error");
      return;
    }

    const errors = validateFields();
    setFieldErrors(errors);

    if (Object.keys(errors).length) {
      const message = "Please check the highlighted fields.";

      setSubmitError(translate(message));
      showToast(translate(message), "error");
      return;
    }

    if (!referenceRef.current) referenceRef.current = createReference();
    setIsSubmitting(true);

    try {
      await submitServiceInquiry({
        inquiryType: "Service & Repair",
        reference: referenceRef.current,
        name: nameValue.trim(),
        email: emailValue.trim(),
        phone: phone.trim(),
        model: model.trim(),
        message: message.trim(),
        images: attachments.map(({ file }) => file),
      });

      attachments.forEach(({ previewUrl }) => {
        URL.revokeObjectURL(previewUrl);
        previewUrlsRef.current.delete(previewUrl);
      });

      setAttachments([]);
      setName(null);
      setEmail(null);
      setPhone("");
      setModel("");
      setMessage("");
      setFieldErrors({});
      referenceRef.current = null;

      setSuccessMessage(
        translate(
          "Your service inquiry has been submitted successfully. Our team will contact you soon."
        )
      );
      showToast(
        translate("Your service inquiry has been submitted successfully."),
        "success",
      );
    } catch (error) {
      let message: string;

      if (error instanceof ApiError && error.status === 401) {
        message =
          "Your sign-in has expired. Sign in again, then retry your inquiry.";
      } else if (error instanceof ApiError && error.status === 403) {
        message =
          "A customer account is required to submit a service inquiry.";
      } else {
        message =
          error instanceof Error
            ? error.message
            : "Unable to submit your inquiry. Please try again.";
      }

      setSubmitError(translate(message));
      showToast(translate(message), "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  const customerSignedIn = isHydrated && user?.role === "customer";
  const nameValue = name ?? (customerSignedIn ? user.name : "");
  const emailValue = email ?? (customerSignedIn ? user.email : "");

  return (
    <main className="page-shell services-page">
      <div className="container">
        <Link href="/" className="link-arrow account-back-home">
          ← {translate("Back to Home")}
        </Link>

        <section className="services-hero">
          <div className="services-hero-content">
            <span className="services-label">
              <Wrench size={15} />
              {translate("PROFESSIONAL MACHINE SUPPORT")}
            </span>

            <h1>
              {translate("Keep your production")}
              <span> {translate("moving forward.")}</span>
            </h1>

            <p>
              {translate(
                "From machine installation to expert repairs and genuine spare parts, we help keep your workshop running smoothly."
              )}
            </p>

            <div className="services-hero-actions">
              <Link href="/contact" className="btn btn-primary">
                {translate("Contact Support")} <ArrowRight size={17} />
              </Link>
              <span className="services-response-note">
                {translate("We're here to help your workshop.")}
              </span>
            </div>
          </div>

          <div className="services-hero-visual">
            <div className="services-hero-icon">
              <Wrench size={68} strokeWidth={1.3} />
            </div>
            <span className="services-visual-caption">
              {translate("Reliable support for every stage of production")}
            </span>
          </div>
        </section>

        <section className="services-options">
          <div className="services-section-heading">
            <div>
              <p className="eyebrow">{translate("HOW WE CAN HELP")}</p>
              <h2>{translate("Our Service & Repair Solutions")}</h2>
              <p>
                {translate(
                  "Explore our support options and find the right assistance for your equipment."
                )}
              </p>
            </div>
          </div>

          <div className="services-card-grid">
            {services.map((service) => {
              const Icon = service.icon;

              return (
                <article className="services-option-card" key={service.number}>
                  <div className="services-card-top">
                    <div className="services-card-icon">
                      <Icon size={27} strokeWidth={1.7} />
                    </div>
                    <span className="services-card-number">
                      {service.number}
                    </span>
                  </div>

                  <span className="services-card-tag">
                    {translate(service.tag)}
                  </span>
                  <h3>{translate(service.title)}</h3>
                  <p>{translate(service.description)}</p>

                  <Link
                    href="/contact"
                    className="services-card-link"
                    aria-label={`${translate("Contact us about")} ${translate(service.title)}`}
                  >
                    {translate("Get support")} <ArrowRight size={16} />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section className="services-updates">
          <div className="services-section-heading">
            <div>
              <p className="eyebrow">{translate("SMART APPAREL SOLUTIONS")}</p>
              <h2>{translate("Latest Updates")}</h2>
              <p>
                {translate(
                  "Explore our service hotline and experience center."
                )}
              </p>
            </div>
          </div>

          <div className="services-updates-grid">
            <article className="services-update-card">
              <ManagedImage
                src={
                  serviceImages.find(
                    (image) => image.entity_id === "service-hotline"
                  )?.public_url
                }
                alt={translate(
                  "Smart Apparel Solutions service hotline and contact information"
                )}
                width={1536}
                height={1024}
                className="services-update-image"
              />
              <div className="services-update-content">
                <h3>{translate("Service Hotline")}</h3>
                <p>
                  {translate(
                    "Need assistance? Contact our team through the service hotline."
                  )}
                </p>
                <Link href="/contact" className="services-card-link">
                  {translate("Contact Support")} <ArrowRight size={16} />
                </Link>
              </div>
            </article>

            <article className="services-update-card">
              <ManagedImage
                src={
                  serviceImages.find(
                    (image) => image.entity_id === "experience-center"
                  )?.public_url
                }
                alt={translate("Smart Apparel Solutions Experience Center")}
                width={1536}
                height={1536}
                className="services-update-image"
              />
              <div className="services-update-content">
                <h3>{translate("Experience Center")}</h3>
                <p>
                  {translate(
                    "Discover our machines, parts and apparel solutions."
                  )}
                </p>
                <Link href="/contact" className="services-card-link">
                  {translate("Get in Touch")} <ArrowRight size={16} />
                </Link>
              </div>
            </article>
          </div>
        </section>

        <section id="service-inquiry" className="services-inquiry-section">
          <div className="services-section-heading">
            <div>
              <p className="eyebrow">{translate("REQUEST ASSISTANCE")}</p>
              <h2>{translate("Submit a Service or Repair Inquiry")}</h2>
              <p>
                {translate(
                  "Submit your service or repair request. Add photos to help our technicians understand the issue."
                )}
              </p>
            </div>
          </div>

          <form
            className="services-inquiry-form page-card"
            onSubmit={handleSubmit}
            noValidate
          >
            {!isHydrated ? (
              <p role="status">
                {translate("Checking your sign-in...")}
              </p>
            ) : null}

            {isHydrated && !customerSignedIn ? (
              <div className="form-feedback form-error" role="status">
                <p>
                  {translate(
                    "Sign in with a customer account to submit an inquiry. Guest submissions are not enabled."
                  )}
                </p>
                <Link
                  className="btn btn-small-outline guest-warning-button"
                  href="/login?returnTo=%2Fservices-repair%23service-inquiry"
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
                  value={nameValue}
                  onChange={(event) => {
                    setName(event.target.value);
                    setFieldErrors((current) => ({ ...current, name: "" }));
                  }}
                  placeholder={translate("Your name")}
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "service-name-error" : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.name ? (
                  <small id="service-name-error" className="form-error-text">
                    {fieldErrors.name}
                  </small>
                ) : null}
              </label>

              <label>
                {translate("Phone")}
                <input
                  required
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(event) => {
                    const value = event.target.value
                      .replace(/[^0-9]/g, "")
                      .slice(0, 10);

                    setPhone(value);
                    setFieldErrors((current) => ({ ...current, phone: "" }));
                  }}
                  placeholder="07XXXXXXXX"
                  pattern="07[0-9]{8}"
                  maxLength={10}
                  minLength={10}
                  title={translate("Please enter a valid phone number.")}
                  autoComplete="tel"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={
                    fieldErrors.phone ? "service-phone-error" : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.phone ? (
                  <small id="service-phone-error" className="form-error-text">
                    {fieldErrors.phone}
                  </small>
                ) : null}
              </label>

              <label className="form-span-two">
                {translate("Email")}
                <input
                  required
                  name="email"
                  type="email"
                  value={emailValue}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setFieldErrors((current) => ({ ...current, email: "" }));
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? "service-email-error" : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.email ? (
                  <small id="service-email-error" className="form-error-text">
                    {fieldErrors.email}
                  </small>
                ) : null}
              </label>

              <label className="form-span-two">
                {translate("Machine / product model")}{" "}
                <span>({translate("optional")})</span>
                <input
                  name="model"
                  value={model}
                  onChange={(event) => {
                    setModel(event.target.value);
                    setFieldErrors((current) => ({ ...current, model: "" }));
                  }}
                  placeholder="e.g. Juki DDL-8700"
                  aria-invalid={Boolean(fieldErrors.model)}
                  aria-describedby={
                    fieldErrors.model ? "service-model-error" : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.model ? (
                  <small id="service-model-error" className="form-error-text">
                    {fieldErrors.model}
                  </small>
                ) : null}
              </label>

              <label className="form-span-two">
                {translate("Describe the issue")}
                <textarea
                  required
                  name="message"
                  rows={5}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      message: "",
                    }));
                  }}
                  placeholder={translate(
                    "Describe the symptoms and when the issue started."
                  )}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={
                    fieldErrors.message ? "service-message-error" : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.message ? (
                  <small id="service-message-error" className="form-error-text">
                    {fieldErrors.message}
                  </small>
                ) : null}
              </label>
            </div>

            <label className="inquiry-upload">
              <strong>{translate("Upload images")}</strong>
              <span>
                {translate(
                  "Up to 5 JPEG, PNG, or WebP images; 5 MB each."
                )}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImages}
                disabled={isSubmitting || !customerSignedIn}
              />
            </label>

            {imageError ? (
              <p className="form-error-text" role="alert">
                {imageError}
              </p>
            ) : null}

            {attachments.length ? (
              <div className="inquiry-previews">
                {attachments.map(({ file, previewUrl }, index) => (
                  <div key={`${file.name}-${file.lastModified}-${index}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt={`${translate("Upload preview")} ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachment(index)}
                      disabled={isSubmitting}
                    >
                      {translate("Remove")}
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !customerSignedIn}
            >
              {isSubmitting
                ? translate("Submitting inquiry...")
                : translate("Submit inquiry")}
            </button>

            {submitError ? (
              <div className="form-feedback form-error" role="alert">
                {submitError}
              </div>
            ) : null}

            {successMessage ? (
            <div className="form-feedback form-success" role="status">
              <p>{successMessage}</p>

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
        </section>

        <section className="services-bottom-cta">
          <div className="services-cta-icon">
            <Headset size={28} />
          </div>
          <div>
            <h2>{translate("Need help with your machine?")}</h2>
            <p>
              {translate(
                "Get in touch with our team and tell us how we can assist your workshop."
              )}
            </p>
          </div>
          <Link href="/contact" className="btn btn-primary">
            {translate("Contact Us")} <ArrowRight size={17} />
          </Link>
        </section>
      </div>
    </main>
  );
}
