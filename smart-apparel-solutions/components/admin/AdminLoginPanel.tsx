"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

function getAdminDestination(value: string | null): string {
  if (value?.startsWith("/admin/") && !value.startsWith("//") && !value.includes("\\")) {
    return value;
  }
  return "/admin/dashboard";
}

export default function AdminLoginPanel() {
  const { loginAdmin, isLoading, isHydrated, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isHydrated && user?.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [isHydrated, router, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await loginAdmin({ email: email.trim(), password });
      const returnTo = new URLSearchParams(window.location.search).get("returnTo");
      router.replace(getAdminDestination(returnTo));
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Unable to sign in.");
    }
  }

  return (
    <main className="admin-login-page">
      <aside className="admin-login-aside">
        <Link href="/" className="admin-login-logo">
          <Image
            src="/images/logo/smart-apperal-logo.png"
            alt="Smart Apparel Solutions"
            width={160}
            height={76}
            priority
          />
        </Link>
        <div className="admin-login-aside-copy">
          <span className="admin-login-eyebrow">OPERATIONS WORKSPACE</span>
          <h1>Everything your store needs, in one place.</h1>
          <p>Manage your catalogue, imagery and store operations from a secure staff workspace.</p>
        </div>
        <div className="admin-login-security">
          <ShieldCheck size={18} />
          <span>Protected staff access</span>
        </div>
      </aside>

      <section className="admin-login-main">
        <div className="admin-login-card">
          <div className="admin-login-brand">
            <span className="admin-login-brand-icon"><KeyRound size={20} /></span>
            <span>Staff sign in<small>ADMIN PORTAL</small></span>
          </div>
          <p className="admin-login-eyebrow">WELCOME BACK</p>
          <h2>Sign in to your workspace</h2>
          <p className="admin-login-description">Use your authorized staff account to continue.</p>

          <form className="admin-login-form" onSubmit={submit}>
            <label htmlFor="admin-email">Work email</label>
            <div className="admin-login-input">
              <span aria-hidden="true">@</span>
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@company.com"
              />
            </div>

            <div className="admin-login-password-label">
              <label htmlFor="admin-password">Password</label>
            </div>
            <div className="admin-login-input">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {error ? <p className="admin-login-error" role="alert">{error}</p> : null}
            <button type="submit" className="admin-primary-button admin-login-submit" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Sign in securely"}
              {!isLoading ? <ArrowRight size={17} /> : null}
            </button>
          </form>

          <p className="admin-login-footnote">
            Need help accessing your account? Contact your system administrator.
          </p>
          <Link href="/" className="admin-login-back">Back to storefront</Link>
        </div>
      </section>
    </main>
  );
}
