"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FolderKanban,
  Image,
  Sparkles,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PanelsTopLeft,
  Search,
  Settings,
  ShoppingCart,
  UsersRound,
  Warehouse,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import ManagedImage from "@/components/ui/ManagedImage";

interface AdminPanelProps {
  title: string;
  description: string;
  children?: ReactNode;
}

const navigation = [
  { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Categories", href: "/admin/categories", icon: FolderKanban },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { label: "Quotations", href: "/admin/quotations", icon: ClipboardList },
  { label: "Inquiries", href: "/admin/inquiries", icon: CircleHelp },
  { label: "Featured products", href: "/admin/featured-products", icon: Sparkles },
  { label: "Customers", href: "/admin/users", icon: UsersRound },
  { label: "Inventory", href: "/admin/inventory", icon: Warehouse },
  { label: "Banners", href: "/admin/banners", icon: PanelsTopLeft },
  { label: "Image library", href: "/admin/images", icon: Image },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export default function AdminPanel({ title, description, children }: AdminPanelProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      router.replace("/admin/login");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Unable to sign out.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  function closeMobileNav() {
    setMobileOpen(false);
  }

  return (
    <div className={`admin-app${collapsed ? " is-sidebar-collapsed" : ""}${mobileOpen ? " is-mobile-nav-open" : ""}`}>
      {mobileOpen ? (
        <button
          type="button"
          className="admin-mobile-scrim"
          aria-label="Close navigation"
          onClick={closeMobileNav}
        />
      ) : null}
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-sidebar-brand">
          <Link href="/admin/dashboard" className="admin-brand-lockup" onClick={closeMobileNav}>
            <span className="admin-brand-mark">S</span>
            <span className="admin-brand-name">Smart Apparel<small>OPERATIONS</small></span>
          </Link>
          <button
            type="button"
            className="admin-sidebar-collapse"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            type="button"
            className="admin-mobile-close"
            onClick={closeMobileNav}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <p className="admin-nav-section-title">WORKSPACE</p>
        <nav className="admin-nav-list">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                href={href}
                key={href}
                className={`admin-nav-link${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={closeMobileNav}
                title={collapsed ? label : undefined}
              >
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
                {active ? <span className="admin-nav-active-mark" /> : null}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-bottom">
          <Link href="/contact" className="admin-help-link" onClick={closeMobileNav} title={collapsed ? "Support" : undefined}>
            <CircleHelp size={18} />
            <span>Help &amp; support</span>
          </Link>
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar">
              {user?.avatar ? (
                <ManagedImage src={user.avatar} alt="" width={36} height={36} />
              ) : (
                (user?.name || "S").trim().charAt(0).toUpperCase()
              )}
            </span>
            <span className="admin-user-copy">
              <strong>{user?.name || "Staff account"}</strong>
              <small>Administrator</small>
            </span>
          </div>
          <button
            type="button"
            className="admin-logout-link"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            title={collapsed ? "Sign out" : undefined}
          >
            <LogOut size={18} />
            <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-leading">
            <button
              type="button"
              className="admin-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span className="admin-breadcrumb">Workspace <ChevronRight size={14} /> <strong>{title}</strong></span>
          </div>
          <div className="admin-topbar-trailing">
            <span className="admin-secure-label"><span /> Secure workspace</span>
            <div className="admin-topbar-profile">
              <span className="admin-topbar-avatar">
                {(user?.name || "S").trim().charAt(0).toUpperCase()}
              </span>
              <span><strong>{user?.name || "Staff account"}</strong><small>Administrator</small></span>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <div className="admin-page-heading">
            <div>
              <p className="admin-page-eyebrow">STORE MANAGEMENT</p>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {pathname === "/admin/dashboard" ? (
              <Link className="admin-quiet-action" href="/admin/products">
                <Search size={16} /> View catalogue
              </Link>
            ) : null}
          </div>
          {logoutError ? <p className="admin-alert-error" role="alert">{logoutError}</p> : null}
          {children}
          <footer className="admin-footer">
            <span>Smart Apparel Solutions <span aria-hidden="true">·</span> Admin workspace</span>
            <Link href="/">View storefront <ChevronLeft size={14} className="admin-footer-arrow" /></Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
