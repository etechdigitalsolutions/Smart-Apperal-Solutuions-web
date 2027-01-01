"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowDown, Search } from "lucide-react";
import AdminPanel from "@/components/admin/AdminPanel";
import ManagedImage from "@/components/ui/ManagedImage";
import { fetchProducts } from "@/lib/api/catalog";
import { uploadImage } from "@/services/imageService";
import { formatCurrency } from "@/lib/utils/helpers";
import type { Product } from "@/types";

type Campaign = {
  campaign_id: string;
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
  is_published: boolean;
};

function toColomboDateTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function fromColomboDateTime(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function FeaturedProductsAdminPage() {
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cardImageIds, setCardImageIds] = useState<Record<string, string | null>>({});
  const [cardImageUrls, setCardImageUrls] = useState<Record<string, string | null>>({});
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [featureConfigured, setFeatureConfigured] = useState(true);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImageId, setUploadingImageId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchProducts(),
      fetch("/api/featured-products", { cache: "no-store", credentials: "same-origin" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load campaign.");
        return result as {
          message?: string;
          data: {
            campaign: Campaign | null;
            products: Product[];
            configured: boolean;
          };
        };
      }),
    ])
      .then(([products, featured]) => {
        if (!active) return;
        setCatalogue(products);
        setCampaign(featured.data.campaign);
        setFeatureConfigured(featured.data.configured);
        setSelectedIds(featured.data.products.map((product) => product.id));
        setCardImageIds(Object.fromEntries(
          featured.data.products.map((product) => [
            product.id,
            product.featuredCardImageId ?? null,
          ]),
        ));
        setCardImageUrls(Object.fromEntries(
          featured.data.products.map((product) => [
            product.id,
            product.promotionalCardImage ?? null,
          ]),
        ));
        setStartAt(toColomboDateTime(featured.data.campaign?.promo_start_at ?? null));
        setEndAt(toColomboDateTime(featured.data.campaign?.promo_end_at ?? null));
        if (!featured.data.configured) {
          setError(featured.message || "Apply the featured products database migration to enable campaign management.");
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load featured products.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return catalogue.filter((product) =>
      !normalized ||
      product.name.toLowerCase().includes(normalized) ||
      product.sku.toLowerCase().includes(normalized),
    );
  }, [catalogue, query]);

  const selected = selectedIds
    .map((id) => catalogue.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product));

  function toggleProduct(product: Product) {
    setError("");
    setMessage("");
    setSelectedIds((current) =>
      current.includes(product.id)
        ? current.filter((id) => id !== product.id)
        : current.length >= 12
          ? current
          : [...current, product.id],
    );
  }

  function moveProduct(index: number, offset: number) {
    setSelectedIds((current) => {
      const next = [...current];
      const target = index + offset;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function uploadCardImage(product: Product, file: File | null) {
    if (!file || uploadingImageId) return;
    setUploadingImageId(product.id);
    setError("");
    setMessage("");
    try {
      const image = await uploadImage(file, {
        category: "featured_product_card",
        entityType: "featured_product",
        entityId: product.id,
        altText: product.name,
        linkUrl: `/products/${product.id}`,
        deviceVariant: "all",
      });
      setCardImageIds((current) => ({ ...current, [product.id]: image.image_id }));
      setCardImageUrls((current) => ({ ...current, [product.id]: image.public_url ?? null }));
      setMessage(`Card image uploaded for ${product.name}. Save the campaign to apply it.`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to upload card image.");
    } finally {
      setUploadingImageId("");
    }
  }

  async function save(publish: boolean) {
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/featured-products", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_ids: selectedIds,
          card_image_ids: Object.fromEntries(
            selectedIds.map((itemId) => [itemId, cardImageIds[itemId] ?? null]),
          ),
          promo_start_at: fromColomboDateTime(startAt),
          promo_end_at: fromColomboDateTime(endAt),
          publish,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to save campaign.");
      const updated = result.data.campaign as Campaign;
      setCampaign(updated);
      if (Array.isArray(result.data.products)) {
        const updatedProducts = result.data.products as Product[];
        setCardImageIds(Object.fromEntries(
          updatedProducts.map((product) => [
            product.id,
            product.featuredCardImageId ?? null,
          ]),
        ));
        setCardImageUrls(Object.fromEntries(
          updatedProducts.map((product) => [
            product.id,
            product.promotionalCardImage ?? null,
          ]),
        ));
      }
      setMessage(publish ? "Featured products published." : "Featured products draft saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save campaign.");
    } finally {
      setSaving(false);
    }
  }

  async function unpublish() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/featured-products", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: false }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to unpublish campaign.");
      setCampaign(result.data.campaign);
      setMessage("Featured products unpublished.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to unpublish campaign.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPanel
      title="Featured products"
      description="Select, order and schedule promotional catalogue products."
    >
      {error ? <p className="admin-alert-error" role="alert">{error}</p> : null}
      {message ? <p className="admin-alert-success" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading featured products...</p> : (
        <div className="featured-products-admin-grid">
          <section className="page-card">
            <div className="featured-products-admin-heading">
              <div>
                <p className="admin-page-eyebrow">CATALOGUE</p>
                <h2>Available products</h2>
              </div>
              <label className="admin-search-field">
                <Search size={17} aria-hidden="true" />
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or item code" />
              </label>
            </div>
            <div className="featured-products-admin-catalogue">
              {filtered.map((product) => {
                const selectedProduct = selectedIds.includes(product.id);
                return (
                  <button
                    type="button"
                    key={product.id}
                    className={`featured-products-admin-product${selectedProduct ? " is-selected" : ""}`}
                    onClick={() => toggleProduct(product)}
                  >
                    <ManagedImage src={product.images[0]} alt="" width={64} height={64} />
                    <span><strong>{product.name}</strong><small>{product.sku || "No item code"}</small></span>
                    <span className="featured-products-admin-price">{formatCurrency(product.price)}</span>
                    <span>{selectedProduct ? "Selected" : "Select"}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="featured-products-admin-side">
            <section className="page-card">
              <h2>Campaign schedule</h2>
              <label>
                Promo start date/time
                <input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} />
              </label>
              <label>
                Promo end date/time
                <input type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} />
              </label>
              <small>All times are configured in Asia/Colombo.</small>
            </section>
            <section className="page-card">
              <div className="featured-products-admin-selected-heading">
                <h2>Selected products</h2>
                <span>{selectedIds.length}/12</span>
              </div>
              {selected.length ? (
                <div className="featured-products-admin-selected">
                  {selected.map((product, index) => (
                    <article key={product.id}>
                      {cardImageUrls[product.id] ? (
                        <ManagedImage
                          src={cardImageUrls[product.id]}
                          alt={product.promotionalCardImageAlt || ""}
                          width={52}
                          height={52}
                        />
                      ) : (
                        <span className="featured-products-admin-no-card-image">
                          No promo art
                        </span>
                      )}
                      <span><strong>{product.name}</strong><small>{index + 1}</small></span>
                      <label className="btn btn-small-outline">
                        <input
                          type="file"
                          accept="image/*"
                          className="image-uploader-input"
                          onChange={(event) => {
                            void uploadCardImage(product, event.target.files?.[0] ?? null);
                            event.currentTarget.value = "";
                          }}
                          disabled={Boolean(uploadingImageId) || saving}
                        />
                        {uploadingImageId === product.id
                          ? "Uploading..."
                          : cardImageIds[product.id]
                            ? "Replace card image"
                            : "Upload card image"}
                      </label>
                      <button type="button" onClick={() => moveProduct(index, -1)} disabled={index === 0} aria-label={`Move ${product.name} up`}><ArrowUp size={16} /></button>
                      <button type="button" onClick={() => moveProduct(index, 1)} disabled={index === selected.length - 1} aria-label={`Move ${product.name} down`}><ArrowDown size={16} /></button>
                      <button type="button" onClick={() => toggleProduct(product)} aria-label={`Remove ${product.name}`}>Remove</button>
                    </article>
                  ))}
                </div>
              ) : <p>No featured products selected.</p>}
              <div className="featured-products-admin-actions">
                <button type="button" className="btn btn-outline" disabled={saving || Boolean(uploadingImageId) || !featureConfigured} onClick={() => void save(false)}>Save Draft</button>
                <button type="button" className="btn btn-primary" disabled={saving || Boolean(uploadingImageId) || !featureConfigured} onClick={() => void save(true)}>Publish</button>
                {campaign?.is_published ? (
                  <button type="button" className="btn btn-outline" disabled={saving || !featureConfigured} onClick={() => void unpublish()}>Unpublish</button>
                ) : null}
              </div>
            </section>
          </aside>
        </div>
      )}
    </AdminPanel>
  );
}
