"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Settings,
  UserRound,
  ClipboardList,
  ReceiptText,
  CreditCard,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { useLanguage } from "@/context/LanguageContext";

interface AccountPanelProps {
  title: React.ReactNode;
  description: string;
  children?: React.ReactNode;
}

const navigation = [
  { label: "Overview", href: "/account", icon: LayoutDashboard },
  { label: "My Profile", href: "/account/profile", icon: UserRound },
  { label: "My Orders", href: "/account/orders", icon: Package },
  { label: "My Inquiries", href: "/account/inquiries", icon: ClipboardList },
  { label: "My Quotations", href: "/account/quotations", icon: ReceiptText },
  { label: "Credit Application", href: "/account/credit-application", icon: CreditCard },
  { label: "My Wishlist", href: "/account/wishlist", icon: Heart },
  { label: "Saved Addresses", href: "/account/addresses", icon: MapPin },
  { label: "Account Settings", href: "/account/settings", icon: Settings },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/account") return pathname === "/account";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AccountPanel({
  title,
  description,
  children,
}: AccountPanelProps) {
  const { translate } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, isHydrated } = useAuth();

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (isHydrated && !user) {
      router.replace(`/login?returnTo=${encodeURIComponent(pathname)}`);
    }
  }, [isHydrated, pathname, router, user]);

  if (!isHydrated || !user) {
    return (
      <main
        className="account-loading"
        aria-busy="true"
        aria-live="polite"
      >
        <div className="account-loading-card" aria-hidden>
          <div className="account-skeleton account-skeleton-sidebar" />
          <div className="account-skeleton account-skeleton-main" />
        </div>

        <p>{translate("Loading your account…")}</p>
      </main>
    );
  }

  async function handleLogout() {
    try {
      await logout();
      setConfirmLogout(false);
      router.replace("/login");
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    }
  }

  const visibleNavigation =
    user.role === "customer"
      ? navigation
      : navigation.filter(
          ({ href }) => href !== "/account/credit-application",
        );

  return (
    <main className="account-shell">
      <div className="account-layout container">
        <aside className="account-sidebar">
          <div className="account-brand">
          <Link
            href="/"
            className="account-brand-logo"
            aria-label="Smart Apparel Solutions home"
          >
            <img
              src="/images/logo/smart-apperal-logo.png"
              alt="Smart Apparel Solutions"
              width={48}
              height={48}
            />
          </Link>

          <Link href="/account" className="account-brand-title">
            <strong>{translate("My account")}</strong>
          </Link>
        </div>

          <div className="account-user">
            <Avatar name={user.name} src={user.avatar} />

            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>

          <nav
            className="account-nav"
            aria-label={translate("Account navigation")}
          >
            {visibleNavigation.map(({ label, href, icon: Icon }) => {
              const active = isActivePath(pathname, href);

              return (
                <Link
                  key={href}
                  href={href}
                  className={active ? "is-active" : undefined}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={18} aria-hidden />
                  <span>{translate(label)}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            className="account-logout"
            onClick={() => {
              setLogoutError("");
              setConfirmLogout(true);
            }}
          >
            <LogOut size={18} aria-hidden />
            {translate("Logout")}
          </button>
        </aside>

        <section className="account-content">
          <div className="account-heading">
            <div>
              <p className="eyebrow">
                {translate("Customer account")}
              </p>

              {typeof title === "string" ? <h1>{title}</h1> : title}
              <p>{description}</p>
            </div>

            <Link href="/products" className="btn btn-primary">
              {translate("Explore equipment")}
            </Link>
          </div>

          {children}
        </section>
      </div>

      <Modal
        open={confirmLogout}
        title={translate("Sign out?")}
        onClose={() => setConfirmLogout(false)}
        actions={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setConfirmLogout(false)}
            >
              {translate("Cancel")}
            </button>

            <button
              type="button"
              className="btn btn-danger"
              onClick={handleLogout}
            >
              {translate("Logout")}
            </button>
          </>
        }
      >
        {logoutError ? (
          <p className="form-feedback form-error" role="alert">
            {translate(logoutError)}
          </p>
        ) : null}

        <p>
          {translate(
            "You will need to sign in again to access your account, orders and wishlist.",
          )}
        </p>
      </Modal>
    </main>
  );
}
