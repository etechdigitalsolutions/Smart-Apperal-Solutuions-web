"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  FolderKanban,
  Package,
  ShoppingCart,
  UsersRound,
} from "lucide-react";
import AdminPanel from "@/components/admin/AdminPanel";
import ManagedImage from "@/components/ui/ManagedImage";
import { fetchCategories, fetchProducts } from "@/lib/api/catalog";
import { formatCurrency } from "@/lib/utils/helpers";
import type { Category, Product } from "@/types";

export default function AdminDashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchProducts(), fetchCategories()]).then((results) => {
      if (!active) return;
      const failures: string[] = [];
      if (results[0].status === "fulfilled") setProducts(results[0].value);
      else failures.push("product catalogue");
      if (results[1].status === "fulfilled") setCategories(results[1].value);
      else failures.push("categories");
      if (failures.length) setError(`Unable to load ${failures.join(" and ")}.`);
      setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <AdminPanel
      title="Overview"
      description="A clear snapshot of your live catalogue and the tools you use to run the store."
    >
      {error ? <p className="admin-alert-error" role="alert">{error}</p> : null}
      <section className="admin-metric-grid" aria-label="Store overview">
        <article className="admin-metric-card">
          <span className="admin-metric-icon is-green"><Package size={19} /></span>
          <span className="admin-metric-label">Products in catalogue</span>
          <strong>{isLoading ? "—" : products.length.toLocaleString()}</strong>
          <small>{isLoading ? "Loading live data" : "Current published catalogue"}</small>
        </article>
        <article className="admin-metric-card">
          <span className="admin-metric-icon is-blue"><FolderKanban size={19} /></span>
          <span className="admin-metric-label">Categories</span>
          <strong>{isLoading ? "—" : categories.length.toLocaleString()}</strong>
          <small>{isLoading ? "Loading live data" : "Current storefront categories"}</small>
        </article>
        <article className="admin-metric-card is-unavailable">
          <span className="admin-metric-icon is-amber"><ShoppingCart size={19} /></span>
          <span className="admin-metric-label">Orders</span>
          <strong>Unavailable</strong>
          <small>No admin order-list API is configured</small>
        </article>
        <article className="admin-metric-card is-unavailable">
          <span className="admin-metric-icon is-violet"><UsersRound size={19} /></span>
          <span className="admin-metric-label">Customers</span>
          <strong>Unavailable</strong>
          <small>No admin customer-list API is configured</small>
        </article>
      </section>

      <section className="admin-overview-grid">
        <div className="admin-overview-card admin-catalogue-card">
          <div className="admin-card-heading">
            <div>
              <p className="admin-page-eyebrow">LIVE DATA</p>
              <h2>Catalogue snapshot</h2>
            </div>
            <Link href="/admin/products" className="admin-card-link">All products <ArrowUpRight size={15} /></Link>
          </div>
          {isLoading ? (
            <p className="admin-inline-state" role="status">Loading products...</p>
          ) : products.length ? (
            <div className="admin-recent-products">
              {products.slice(0, 5).map((product) => (
                <article className="admin-recent-product" key={product.id}>
                  <ManagedImage src={product.images[0]} alt="" width={54} height={48} />
                  <span className="admin-recent-product-name">
                    <strong>{product.name}</strong>
                    <small>{product.brand} <span aria-hidden="true">·</span> {product.sku || "No SKU"}</small>
                  </span>
                  <strong className="admin-recent-product-price">{formatCurrency(product.price)}</strong>
                  <Link
                    href={`/admin/images?entity_type=product&entity_id=${encodeURIComponent(product.id)}&category=product`}
                    aria-label={`Manage images for ${product.name}`}
                    className="admin-row-action"
                  >
                    <ArrowUpRight size={16} />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="admin-dashboard-empty">
              <Boxes size={22} />
              <p>The live catalogue has no products to display.</p>
            </div>
          )}
        </div>

        <div className="admin-overview-card admin-quick-actions">
          <div className="admin-card-heading">
            <div>
              <p className="admin-page-eyebrow">SHORTCUTS</p>
              <h2>Quick actions</h2>
            </div>
          </div>
          <Link href="/admin/products" className="admin-shortcut">
            <span className="admin-shortcut-icon is-green"><Package size={18} /></span>
            <span><strong>Browse products</strong><small>Review your catalogue</small></span>
            <ArrowUpRight size={16} />
          </Link>
          <Link href="/admin/categories" className="admin-shortcut">
            <span className="admin-shortcut-icon is-blue"><FolderKanban size={18} /></span>
            <span><strong>Category images</strong><small>Manage category artwork</small></span>
            <ArrowUpRight size={16} />
          </Link>
          <Link href="/admin/banners" className="admin-shortcut">
            <span className="admin-shortcut-icon is-amber"><ShoppingCart size={18} /></span>
            <span><strong>Store promotions</strong><small>Manage banners and campaigns</small></span>
            <ArrowUpRight size={16} />
          </Link>
          <Link href="/admin/images" className="admin-shortcut">
            <span className="admin-shortcut-icon is-violet"><Boxes size={18} /></span>
            <span><strong>Image library</strong><small>Manage entity images</small></span>
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <div className="admin-dashboard-note">
        <span className="admin-dashboard-note-icon"><ShoppingCart size={18} /></span>
        <p><strong>Operational data is intentionally limited.</strong> Order totals, revenue, customer counts and sales trends are omitted until the backend exposes verified admin reporting APIs.</p>
      </div>
    </AdminPanel>
  );
}
