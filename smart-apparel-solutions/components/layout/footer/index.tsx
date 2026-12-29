
"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUp, Mail, MapPin, Phone, Clock3 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import config from "@/config";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { subscribeToNewsletter } from "@/services/newsletterService";

export default function Footer() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [newsletterError, setNewsletterError] = useState("");
  const submissionInProgress = useRef(false);

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInProgress.current) return;

    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setNewsletterMessage("");
      setNewsletterError("Enter a valid email address.");
      return;
    }

    submissionInProgress.current = true;
    setIsSubmitting(true);
    setNewsletterMessage("");
    setNewsletterError("");
    try {
      const alreadySubscribed = await subscribeToNewsletter(normalizedEmail);
      setEmail("");
      setNewsletterMessage(
        alreadySubscribed
          ? "This email address is already subscribed."
          : "You have successfully subscribed.",
      );
      showToast(
        translate(
          alreadySubscribed
            ? "This email address is already subscribed."
            : "You have successfully subscribed.",
        ),
        alreadySubscribed ? "info" : "success",
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to subscribe right now. Please try again.";
      setNewsletterError(message);
      showToast(translate(message), "error");
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-column footer-brand-column">
            <Link href="/" className="footer-brand">
              Smart Apparel Solutions
            </Link>

            <p className="footer-description">
              {translate("Industrial sewing, cutting and finishing machines for workshops across Sri Lanka. Quality equipment and dependable support for your business.")}
            </p>

            <div className="footer-newsletter-section">
              <h4>{translate("Stay in the loop")}</h4>
              <p>{translate("Subscribe to receive product updates and latest news.")}</p>

              <form className="footer-newsletter" onSubmit={subscribe}>
                <div className="footer-newsletter-input">
                  <Mail size={18} aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    required
                    aria-label={translate("Email address")}
                    placeholder={translate("Enter your email address")}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setNewsletterError("");
                      setNewsletterMessage("");
                    }}
                    disabled={isSubmitting}
                  />
                </div>

                <button
                  type="submit"
                  className="footer-newsletter-button"
                  aria-label={translate("Subscribe to newsletter")}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? translate("Subscribing...") : translate("Subscribe")}
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>
              {newsletterError ? (
                <p className="form-feedback form-error" role="alert">
                  {translate(newsletterError)}
                </p>
              ) : null}

              {newsletterMessage ? (
                <p className="form-feedback" role="status">
                  {translate(newsletterMessage)}
                </p>
              ) : null}
            </div>

            <div className="payment-row">
              <Image src="/images/payments/visa-logo.png" alt="Visa" width={52} height={32} className="payment-logo" />
              <Image src="/images/payments/mastercard-logo.png" alt="Mastercard" width={52} height={32} className="payment-logo" />
              <Image src="/images/payments/koko-logo.png" alt="Koko" width={58} height={26} className="payment-logo payment-logo-koko" />
              <Image src="/images/payments/webxpay-cards.png" alt="Webxpay accepted cards" width={86} height={32} className="payment-logo payment-logo-webxpay" />
            </div>
          </div>

          <div className="footer-column">
            <h4>{translate("Product Index")}</h4>
            <ul>
              <li><Link href="/products?category=sewing-machines">{translate("Sewing Machines")}</Link></li>
              <li><Link href="/products?category=cutting">{translate("Cutting")}</Link></li>
              <li><Link href="/products?category=ironing-finishing">{translate("Ironing & Finishing")}</Link></li>
              <li><Link href="/products?category=spare-parts">{translate("Spare Parts")}</Link></li>
              <li><Link href="/products?category=accessories">{translate("Accessories")}</Link></li>
            </ul>
          </div>

          <div className="footer-column">
            <h4>{translate("Customer Support")}</h4>
            <ul>
              <li><Link href="/about">{translate("About Us")}</Link></li>
              <li><Link href="/contact">{translate("Contact Us")}</Link></li>
              <li><Link href="/track-order">{translate("Track Order")}</Link></li>
              <li><Link href="/installments">{translate("Installments")}</Link></li>
              <li><Link href="/services-repair">{translate("Services & Repair")}</Link></li>
            </ul>
          </div>

          <div className="footer-column footer-contact-column">
            <h4>{translate("Visit Our Showroom")}</h4>

            <div className="footer-contact-item">
              <MapPin size={18} aria-hidden="true" />
              <p>{config.address}</p>
            </div>

            <div className="footer-contact-item">
              <Clock3 size={18} aria-hidden="true" />
              <p>{translate("Mon–Sat: 9:00 AM – 7:00 PM")}</p>
            </div>

            <div className="footer-contact-item">
              <Phone size={18} aria-hidden="true" />
              <p>{config.phone}</p>
            </div>

            <div className="footer-contact-item">
              <Mail size={18} aria-hidden="true" />
              <p>{config.email}</p>
            </div>

            <div className="social-links" aria-label="Social media links">
            <Link
              href="https://www.facebook.com/smartapparelsolutions.lk"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <Image src="/images/social/facebook.png" alt="" width={18} height={18} />
            </Link>

            <Link
              href="https://youtube.com/@smartapparelsolutions3306?si=7KMyVY40jb5flqXx"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
            >
              <Image src="/images/social/youtube.png" alt="" width={18} height={18} />
            </Link>

            <Link
              href="https://www.instagram.com/smartapparelsolutions.lk?fqnt=YnJsdHRjMDh4ZDMx"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <Image src="/images/social/instagram.png" alt="" width={18} height={18} />
            </Link>

            <Link
              href="https://www.tiktok.com/@smart.apparel.solutions"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
            >
              <Image src="/images/social/tiktok.svg" alt="" width={18} height={18} />
            </Link>
          </div>
            <div className="social-links" aria-label={translate("Social media links")}>
              <Link href="https://www.facebook.com/smartapparelsolutions.lk/" target="_blank" rel="noreferrer" aria-label="Facebook">
                <Image src="/images/social/facebook.png" alt="" width={18} height={18} />
              </Link>
              <Link href="https://www.youtube.com/@smartapparelsolutions3306" target="_blank" rel="noreferrer" aria-label="YouTube">
                <Image src="/images/social/youtube.png" alt="" width={18} height={18} />
              </Link>
              <Link href="https://www.tiktok.com/@smart.apparel.solutions" target="_blank" rel="noreferrer" aria-label="TikTok">
                <Image src="/images/social/tiktok.svg" alt="" width={18} height={18} />
              </Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>{translate("© 2026 Smart Apparel Solutions. All rights reserved.")}</p>

          <div className="footer-bottom-actions">
            <Link
              href={config.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="footer-whatsapp"
              aria-label={translate("Chat on WhatsApp")}
              title={translate("Chat on WhatsApp")}
            >
              <Image src="/images/social/whatsapp.png" alt="" width={22} height={22} />
            </Link>

            <Link href="#top" className="back-to-top" aria-label={translate("Back to top")} title={translate("Back to top")}>
              <ArrowUp size={20} strokeWidth={2.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
