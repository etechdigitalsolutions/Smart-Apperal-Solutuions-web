"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  Wrench,
  Settings2,
  ClipboardCheck,
  PackageCheck,
  ArrowRight,
  Headset,
} from "lucide-react";
import ManagedImage from "@/components/ui/ManagedImage";
import { listImages } from "@/services/imageService";
import type { ImageRecord } from "@/types/images";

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
  const { user } = useAuth();
  const [images, setImages] = useState<string[]>([]);
  const [imageError, setImageError] = useState("");
  const [submissionError, setSubmissionError] = useState(false);
  const [serviceImages, setServiceImages] = useState<ImageRecord[]>([]);

  useEffect(() => {
    let active = true;
    listImages({ category: "homepage", perPage: 100 })
      .then((records) => {
        if (active) setServiceImages(records);
      })
      .catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : "Unable to load service images.");
      });
    return () => { active = false; };
  }, []);

  function handleImages(event: ChangeEvent<HTMLInputElement>) {
    setImageError("");
    const files = Array.from(event.target.files ?? []);
    if (files.length + images.length > 5) {
      setImageError("You can upload up to 5 images.");
      return;
    }
    files.forEach((file) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setImageError("Only JPG, JPEG, PNG and WEBP files are supported.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setImageError("Each image must be 5 MB or smaller.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") setImages((current) => [...current, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError(true);
  }

  return (
    <main className="page-shell services-page">
      <div className="container">
        <Link href="/" className="link-arrow account-back-home">
          ← Back to Home
        </Link>

        <section className="services-hero">
          <div className="services-hero-content">
            <span className="services-label">
              <Wrench size={15} />
              PROFESSIONAL MACHINE SUPPORT
            </span>

            <h1>
              Keep your production
              <span> moving forward.</span>
            </h1>

            <p>
              From machine installation to expert repairs and genuine spare
              parts, we help keep your workshop running smoothly.
            </p>

            <div className="services-hero-actions">
              <Link href="/contact" className="btn btn-primary">
                Contact Support <ArrowRight size={17} />
              </Link>
              <span className="services-response-note">
                We&apos;re here to help your workshop.
              </span>
            </div>
          </div>

          <div className="services-hero-visual">
            <div className="services-hero-icon">
              <Wrench size={68} strokeWidth={1.3} />
            </div>
            <span className="services-visual-caption">
              Reliable support for every stage of production
            </span>
          </div>
        </section>

        <section className="services-options">
          <div className="services-section-heading">
            <div>
              <p className="eyebrow">HOW WE CAN HELP</p>
              <h2>Our Service & Repair Solutions</h2>
              <p>
                Explore our support options and find the right assistance for
                your equipment.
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

                  <span className="services-card-tag">{service.tag}</span>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>

                  <Link
                    href="/contact"
                    className="services-card-link"
                    aria-label={`Contact us about ${service.title}`}
                  >
                    Get support <ArrowRight size={16} />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
        <section className="services-updates">
  <div className="services-section-heading">
    <div>
      <p className="eyebrow">SMART APPAREL SOLUTIONS</p>
      <h2>Latest Updates</h2>
      <p>Explore our service hotline and experience center.</p>
    </div>
  </div>

  <div className="services-updates-grid">
    <article className="services-update-card">
      <ManagedImage
        src={serviceImages.find((image) => image.entity_id === "service-hotline")?.public_url}
        alt="Smart Apparel Solutions service hotline and contact information"
        width={1536}
        height={1024}
        className="services-update-image"
      />
      <div className="services-update-content">
        <h3>Service Hotline</h3>
        <p>Need assistance? Contact our team through the service hotline.</p>
        <Link href="/contact" className="services-card-link">
          Contact Support <ArrowRight size={16} />
        </Link>
      </div>
    </article>

    <article className="services-update-card">
      <ManagedImage
        src={serviceImages.find((image) => image.entity_id === "experience-center")?.public_url}
        alt="Smart Apparel Solutions Experience Center"
        width={1536}
        height={1536}
        className="services-update-image"
      />
      <div className="services-update-content">
        <h3>Experience Center</h3>
        <p>Discover our machines, parts and apparel solutions.</p>
        <Link href="/contact" className="services-card-link">
          Get in Touch <ArrowRight size={16} />
        </Link>
      </div>
    </article>
  </div>
</section>

        <section className="services-inquiry-section">
          <div className="services-section-heading">
            <div>
              <p className="eyebrow">REQUEST ASSISTANCE</p>
              <h2>Submit a Service or Repair Inquiry</h2>
              <p>Guest submissions are welcome. Add photos to help our technicians understand the issue.</p>
            </div>
          </div>
          <form className="services-inquiry-form page-card" onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>Name<input required name="name" defaultValue={user?.name ?? ""} placeholder="Your name" /></label>
              <label>Phone<input required name="phone" type="tel" inputMode="numeric" placeholder="07XXXXXXXX" pattern="07[0-9]{8}" maxLength={10} minLength={10} title="Please enter a valid phone number." onChange={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9]/g, "").slice(0, 10); }} onInvalid={(e) => e.currentTarget.setCustomValidity("Please enter a valid phone number.")} onInput={(e) => e.currentTarget.setCustomValidity("")} /></label>
              <label className="form-span-two">Email<input required name="email" type="email" defaultValue={user?.email ?? ""} placeholder="you@example.com" /></label>
              <label className="form-span-two">Describe the issue<textarea required name="message" rows={5} placeholder="Machine model, symptoms and preferred support" /></label>
            </div>
            <label className="inquiry-upload">
              <strong>Upload images</strong>
              <span>Preview only; files cannot be submitted until an upload API is available.</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleImages} />
            </label>
            {imageError ? <p className="form-error-text" role="alert">{imageError}</p> : null}
            {images.length ? (
              <div className="inquiry-previews">
                {images.map((image, index) => (
                  <div key={`${index}-${image.slice(-12)}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={`Upload preview ${index + 1}`} />
                    <button type="button" onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
                  </div>
                ))}
              </div>
            ) : null}
            <button type="submit" className="btn btn-primary">Submit inquiry</button>
            {submissionError ? (
              <div className="form-feedback form-error" role="alert">
                The service inquiry could not be submitted because no backend
                inquiry endpoint is implemented. Your details and image
                previews have not been saved.
              </div>
            ) : null}
          </form>
        </section>

        <section className="services-bottom-cta">
          <div className="services-cta-icon">
            <Headset size={28} />
          </div>
          <div>
            <h2>Need help with your machine?</h2>
            <p>
              Get in touch with our team and tell us how we can assist your
              workshop.
            </p>
          </div>
          <Link href="/contact" className="btn btn-primary">
            Contact Us <ArrowRight size={17} />
          </Link>
        </section>
      </div>
    </main>
  );
}
