"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Search, SlidersHorizontal } from "lucide-react";
import AdminPanel from "@/components/admin/AdminPanel";
import { formatCurrency } from "@/lib/utils/helpers";
import { fetchProducts } from "@/lib/api/catalog";
import type { Product } from "@/types";
import ManagedImage from "@/components/ui/ManagedImage";

const PAGE_SIZE = 10;

export default function AdminProductsPage() {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => { if (active) setLiveProducts(items); })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load products.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const categories = useMemo(
    () => [...new Set(liveProducts.map((product) => product.category).filter(Boolean))].sort(),
    [liveProducts],
  );
  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return liveProducts.filter((product) => {
      const matchesQuery = !normalizedQuery ||
        [product.name, product.brand, product.sku, product.modelCode]
          .some((value) => value.toLowerCase().includes(normalizedQuery));
      const matchesCategory = category === "all" || product.category === category;
      const matchesAvailability = availability === "all" ||
        (availability === "available" ? product.stock > 0 : product.stock <= 0);
      return matchesQuery && matchesCategory && matchesAvailability;
    });
  }, [availability, category, liveProducts, query]);
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const visibleProducts = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function resetPage() {
    setPage(1);
  }

  return (
    <AdminPanel
      title="Product catalogue"
      description="Search and review live product listings, pricing, availability and managed photography."
    >
      <div className="admin-list-toolbar">
        <label className="admin-search-field">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search products</span>
          <input
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.target.value); resetPage(); }}
            placeholder="Search name, brand or SKU"
          />
        </label>
        <label className="admin-filter-field">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="sr-only">Filter by category</span>
          <select value={category} onChange={(event) => { setCategory(event.target.value); resetPage(); }}>
            <option value="all">All categories</option>
            {categories.map((name) => <option value={name} key={name}>{name}</option>)}
          </select>
        </label>
        <label className="admin-filter-field">
          <span className="sr-only">Filter by availability</span>
          <select value={availability} onChange={(event) => { setAvailability(event.target.value); resetPage(); }}>
            <option value="all">All stock states</option>
            <option value="available">In stock</option>
            <option value="unavailable">Out of stock</option>
          </select>
        </label>
        <Link href="/products" className="admin-quiet-action">View storefront <ArrowUpRight size={15} /></Link>
      </div>

      <div className="admin-list-summary">
        <strong>Products</strong>
        <span>{isLoading ? "Loading catalogue..." : `${filteredProducts.length} of ${liveProducts.length} products`}</span>
      </div>

      {isLoading ? <div className="admin-table-state" role="status">Loading products...</div> : null}
      {error ? <div className="admin-table-state is-error" role="alert">{error}</div> : null}
      {!isLoading && !error && !filteredProducts.length ? (
        <div className="admin-table-state">No products match these filters.</div>
      ) : null}
      {!isLoading && !error && filteredProducts.length ? (
        <>
          <div className="admin-product-table-wrap">
            <table className="admin-product-table">
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Images</th></tr>
              </thead>
              <tbody>
                {visibleProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="admin-product-cell">
                        <ManagedImage src={product.images[0]} alt="" width={54} height={48} />
                        <span><strong>{product.name}</strong><small>{product.brand} · {product.sku || "No SKU"}</small></span>
                      </div>
                    </td>
                    <td>{product.category}</td>
                    <td className="admin-product-price">{formatCurrency(product.price)}</td>
                    <td><span className={`admin-stock-badge${product.stock > 0 ? " is-available" : " is-unavailable"}`}>{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</span></td>
                    <td>
                      <Link
                        href={`/admin/images?entity_type=product&entity_id=${encodeURIComponent(product.id)}&category=product`}
                        className="admin-table-action"
                      >
                        Manage images <ArrowUpRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-pagination">
            <span>Page {page} of {pageCount}</span>
            <div>
              <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
              <button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>Next</button>
            </div>
          </div>
        </>
      ) : null}
    </AdminPanel>
  );
}
