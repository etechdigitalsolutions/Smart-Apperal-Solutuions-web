import Link from "next/link";
import { ShieldX } from "lucide-react";

export default function AdminUnauthorizedPage() {
  return (
    <main className="admin-login-page">
      <section className="admin-login-card admin-denied-card">
        <div className="admin-login-brand">
          <span className="admin-login-brand-icon"><ShieldX size={22} /></span>
          <span>Smart Apparel <small>ADMINISTRATION</small></span>
        </div>
        <p className="admin-login-eyebrow">Access restricted</p>
        <h1>This account can&apos;t access the admin portal.</h1>
        <p>Sign in with an authorized staff account or return to the storefront.</p>
        <div className="admin-login-actions">
          <Link className="admin-primary-button" href="/admin/login">Use a staff account</Link>
          <Link className="admin-secondary-button" href="/">Return to storefront</Link>
        </div>
      </section>
    </main>
  );
}
