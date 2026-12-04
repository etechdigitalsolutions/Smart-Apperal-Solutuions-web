"use client";

import { useCallback, useEffect, useState } from "react";
import AdminPanel from "@/components/admin/AdminPanel";
import ImageUploader from "@/components/admin/ImageUploader";
import ManagedImage from "@/components/ui/ManagedImage";
import {
  deleteImage,
  listImages,
  replaceImage,
  updateImage,
} from "@/services/imageService";
import type { DeviceVariant, ImageCategory, ImageRecord } from "@/types/images";

export default function BannerManagerPage() {
  const [banners, setBanners] = useState<ImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [uploadCategory, setUploadCategory] = useState<"promotional" | "hero_banner">("promotional");
  const [deviceVariant, setDeviceVariant] = useState<DeviceVariant>("all");
  const [campaignId, setCampaignId] = useState("");
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploadOrder, setUploadOrder] = useState(0);
  const [promoStartAt, setPromoStartAt] = useState("");
  const [promoEndAt, setPromoEndAt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [promotional, hero] = await Promise.all([
        listImages({ category: "promotional", active: false, perPage: 100 }),
        listImages({ category: "hero_banner", active: false, perPage: 100 }),
      ]);
      setBanners([...promotional, ...hero].sort((a, b) =>
        a.display_order - b.display_order ||
        b.created_at.localeCompare(a.created_at),
      ));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load banners.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  async function toggleActive(banner: ImageRecord) {
    setBusyId(banner.image_id);
    setError("");
    setMessage("");
    try {
      const updated = await updateImage(banner.image_id, { is_active: !banner.is_active });
      setBanners((current) => current.map((item) =>
        item.image_id === updated.image_id ? updated : item,
      ));
      setMessage(updated.is_active ? "Banner activated." : "Banner deactivated.");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update banner.");
    } finally {
      setBusyId("");
    }
  }

  async function removeBanner(banner: ImageRecord) {
    if (!window.confirm(`Delete banner "${banner.alt_text || banner.image_id}"?`)) return;
    setBusyId(banner.image_id);
    setError("");
    setMessage("");
    try {
      await deleteImage(banner.image_id);
      setBanners((current) => current.filter((item) => item.image_id !== banner.image_id));
      setMessage("Banner deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete banner.");
    } finally {
      setBusyId("");
    }
  }

  async function replaceBanner(banner: ImageRecord, file: File | null) {
    if (!file) return;
    setBusyId(banner.image_id);
    setError("");
    setMessage("");
    try {
      const updated = await replaceImage(banner.image_id, file);
      setBanners((current) => current.map((item) =>
        item.image_id === updated.image_id ? updated : item,
      ));
      setMessage("Banner image replaced.");
    } catch (replaceError) {
      setError(replaceError instanceof Error ? replaceError.message : "Unable to replace banner.");
    } finally {
      setBusyId("");
    }
  }

  const uploadType: ImageCategory = uploadCategory;

  return (
    <AdminPanel
      title="Banner management"
      description="Upload, replace, schedule and manage the active storefront promotions."
    >
      <div className="page-card" style={{ marginBottom: "1.5rem" }}>
        <h2>Upload new banner</h2>
        <div className="entity-image-manager-filters">
          <label>
            Banner type
            <select
              value={uploadCategory}
              onChange={(event) => setUploadCategory(event.target.value as "promotional" | "hero_banner")}
            >
              <option value="promotional">Promotional banner</option>
              <option value="hero_banner">Hero banner</option>
            </select>
          </label>
          <label>
            Device variant
            <select value={deviceVariant} onChange={(event) => setDeviceVariant(event.target.value as DeviceVariant)}>
              <option value="all">All devices</option>
              <option value="desktop">Desktop</option>
              <option value="mobile">Mobile</option>
            </select>
          </label>
          <label>
            Campaign / banner ID
            <input
              value={campaignId}
              onChange={(event) => setCampaignId(event.target.value)}
              placeholder="Use the same ID for desktop and mobile variants"
            />
          </label>
          <label>Alt text<input value={altText} onChange={(event) => setAltText(event.target.value)} /></label>
          <label>Caption<input value={caption} onChange={(event) => setCaption(event.target.value)} /></label>
          <label>Link URL<input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="/products" /></label>
          <label>Display order<input type="number" min="0" value={uploadOrder} onChange={(event) => setUploadOrder(Number(event.target.value))} /></label>
          <label>Promotion starts<input type="datetime-local" value={promoStartAt} onChange={(event) => setPromoStartAt(event.target.value)} /></label>
          <label>Promotion ends<input type="datetime-local" value={promoEndAt} onChange={(event) => setPromoEndAt(event.target.value)} /></label>
        </div>
        <ImageUploader
          category={uploadType}
          entityType="promotion"
          entityId={campaignId.trim() || undefined}
          altText={altText}
          caption={caption}
          linkUrl={linkUrl}
          deviceVariant={deviceVariant}
          displayOrder={uploadOrder}
          promoStartAt={promoStartAt ? new Date(promoStartAt).toISOString() : null}
          promoEndAt={promoEndAt ? new Date(promoEndAt).toISOString() : null}
          label="Choose banner image"
          onUploaded={() => {
            setAltText("");
            setCaption("");
            setLinkUrl("");
            setPromoStartAt("");
            setPromoEndAt("");
            setMessage("Banner uploaded.");
            void load();
          }}
          onError={setError}
        />
      </div>

      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {message ? <p className="form-success-text" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading banners...</p> : null}
      {!loading && !error && !banners.length ? (
        <div className="empty-state"><p>No banners uploaded yet.</p></div>
      ) : null}
      {!loading && banners.length ? (
        <div className="page-card admin-table banner-admin-table">
          <div className="admin-table-row admin-table-head">
            <span>Preview</span><span>Alt / caption</span><span>Variant</span>
            <span>Order</span><span>Status</span><span>Actions</span>
          </div>
          {banners.map((banner) => (
            <div className="admin-table-row" key={banner.image_id}>
              <span>
                <ManagedImage
                  src={banner.public_url}
                  alt={banner.alt_text || "Banner"}
                  width={90}
                  height={45}
                />
              </span>
              <span>
                <strong>{banner.alt_text || "—"}</strong>
                {banner.caption ? <small>{banner.caption}</small> : null}
                {banner.promo_start_at ? (
                  <small>
                    {new Date(banner.promo_start_at).toLocaleDateString()} –{" "}
                    {banner.promo_end_at ? new Date(banner.promo_end_at).toLocaleDateString() : "ongoing"}
                  </small>
                ) : null}
              </span>
              <span>{banner.device_variant}</span>
              <span>{banner.display_order}</span>
              <span>{banner.is_active ? "Active" : "Inactive"}</span>
              <span className="banner-actions">
                <label className="btn btn-small-outline">
                  <input
                    type="file"
                    accept="image/*"
                    className="image-uploader-input"
                    disabled={Boolean(busyId)}
                    onChange={(event) => {
                      void replaceBanner(banner, event.currentTarget.files?.[0] ?? null);
                      event.currentTarget.value = "";
                    }}
                  />
                  Replace
                </label>
                <button type="button" className="btn btn-small-outline" disabled={Boolean(busyId)} onClick={() => void toggleActive(banner)}>
                  {busyId === banner.image_id ? "Working..." : banner.is_active ? "Deactivate" : "Activate"}
                </button>
                <button type="button" className="btn btn-small-outline" disabled={Boolean(busyId)} onClick={() => void removeBanner(banner)}>
                  Delete
                </button>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </AdminPanel>
  );
}
