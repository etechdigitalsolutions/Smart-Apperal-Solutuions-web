"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ManagedImage from "@/components/ui/ManagedImage";
import {
  deleteImage,
  listImages,
  replaceImage,
  updateImage,
  uploadImage,
} from "@/services/imageService";
import type { DeviceVariant, ImageCategory, ImageRecord } from "@/types/images";

const CATEGORY_OPTIONS: Array<{ value: ImageCategory; label: string }> = [
  { value: "product", label: "Product primary" },
  { value: "product_gallery", label: "Product gallery" },
  { value: "product_thumbnail", label: "Product thumbnail" },
  { value: "featured_product_card", label: "Featured product card" },
  { value: "workshop_hero", label: "Workshop hero slide" },
  { value: "category", label: "Category" },
  { value: "subcategory", label: "Subcategory" },
  { value: "brand", label: "Brand" },
  { value: "blog", label: "Blog" },
  { value: "homepage", label: "Homepage section" },
  { value: "misc", label: "Miscellaneous" },
];

const HOMEPAGE_SECTIONS = [
  { id: "1", label: "01 - Sewing & Construction" },
  { id: "2", label: "02 - Cutting & Preparation" },
  { id: "3", label: "03 - Finishing & Pressing" },
  { id: "4", label: "04 - Embroidery & Detail" },
  { id: "facebook-flyer", label: "Facebook promotional flyer" },
];

const DEFAULT_ENTITY_TYPE: Record<ImageCategory, string> = {
  product: "product",
  product_gallery: "product",
  product_thumbnail: "product",
  promotional: "promotion",
  hero_banner: "promotion",
  category: "category",
  subcategory: "subcategory",
  brand: "brand",
  user_avatar: "user",
  blog: "blog",
  homepage: "homepage",
  featured_product_card: "featured_product",
  workshop_hero: "workshop_hero",
  misc: "",
};

type WorkshopHeroDraft = {
  altText: string;
  caption: string;
  linkUrl: string;
  displayOrder: string;
  deviceVariant: DeviceVariant;
  promoStartAt: string;
  promoEndAt: string;
};

function toColomboInput(value: string | null): string {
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
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function fromColomboInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function workshopHeroDraftFromRecord(record: ImageRecord): WorkshopHeroDraft {
  return {
    altText: record.alt_text || "",
    caption: record.caption || "",
    linkUrl: record.link_url || "",
    displayOrder: String(record.display_order),
    deviceVariant: record.device_variant,
    promoStartAt: toColomboInput(record.promo_start_at),
    promoEndAt: toColomboInput(record.promo_end_at),
  };
}

type Props = {
  initialEntityType?: string;
  initialEntityId?: string;
  initialCategory?: ImageCategory;
};

export default function EntityImageManager({
  initialEntityType = "product",
  initialEntityId = "",
  initialCategory = "product",
}: Props) {
  const [entityType, setEntityType] = useState(initialEntityType);
  const [entityId, setEntityId] = useState(initialEntityId);
  const [category, setCategory] = useState<ImageCategory>(initialCategory);
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [deviceVariant, setDeviceVariant] = useState<DeviceVariant>("all");
  const [promoStartAt, setPromoStartAt] = useState("");
  const [promoEndAt, setPromoEndAt] = useState("");
  const [workshopHeroDrafts, setWorkshopHeroDrafts] = useState<
    Record<string, WorkshopHeroDraft>
  >({});
  const [records, setRecords] = useState<ImageRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyImageId, setBusyImageId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const loadRequestId = useRef(0);
  const isWorkshopHero = category === "workshop_hero";

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const loadImages = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    const isWorkshopHero = category === "workshop_hero";
    if (!entityType || (!isWorkshopHero && !entityId.trim())) {
      setRecords([]);
      setLoading(false);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await listImages({
        ...(isWorkshopHero
          ? { category: "workshop_hero" as const }
          : { entityType, entityId: entityId.trim() }),
        active: false,
        perPage: 100,
      });
      if (requestId === loadRequestId.current) setRecords(result);
    } catch (loadError) {
      if (requestId === loadRequestId.current) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load entity images.");
      }
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [category, entityId, entityType]);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void loadImages(); }, 300);
    return () => {
      window.clearTimeout(timeout);
      loadRequestId.current += 1;
    };
  }, [loadImages]);

  function chooseFile(file: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setError("");
    setMessage("");
  }

  async function uploadSelected() {
    const isWorkshopHero = category === "workshop_hero";
    if (!selectedFile || (!isWorkshopHero && !entityId.trim()) || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const existing = records.find((record) => record.category === category);
      if (
        existing &&
        category !== "product_gallery" &&
        category !== "misc" &&
        !isWorkshopHero
      ) {
        await replaceImage(existing.image_id, selectedFile);
      } else {
        const nextDisplayOrder = records
          .filter((record) => record.category === category)
          .reduce((max, record) => Math.max(max, record.display_order), -1) + 1;
        await uploadImage(selectedFile, {
          category,
          entityType: entityType || DEFAULT_ENTITY_TYPE[category],
          entityId: entityId.trim() || undefined,
          altText: altText.trim() || selectedFile.name.replace(/\.[^.]+$/, ""),
          caption: isWorkshopHero ? caption.trim() : undefined,
          linkUrl: isWorkshopHero ? linkUrl.trim() : undefined,
          deviceVariant: isWorkshopHero ? deviceVariant : undefined,
          displayOrder: nextDisplayOrder,
          promoStartAt: isWorkshopHero ? fromColomboInput(promoStartAt) : undefined,
          promoEndAt: isWorkshopHero ? fromColomboInput(promoEndAt) : undefined,
        });
      }
      chooseFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Image saved.");
      setCaption("");
      setLinkUrl("");
      setPromoStartAt("");
      setPromoEndAt("");
      await loadImages();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to save image.");
    } finally {
      setBusy(false);
    }
  }

  function updateWorkshopHeroDraft(
    record: ImageRecord,
    field: keyof WorkshopHeroDraft,
    value: string,
  ) {
    setWorkshopHeroDrafts((current) => ({
      ...current,
      [record.image_id]: {
        ...(current[record.image_id] ?? workshopHeroDraftFromRecord(record)),
        [field]: value,
      },
    }));
  }

  async function saveWorkshopHeroMetadata(record: ImageRecord) {
    const draft =
      workshopHeroDrafts[record.image_id] ?? workshopHeroDraftFromRecord(record);
    if (busyImageId) return;
    const order = Number(draft.displayOrder);
    if (!Number.isSafeInteger(order) || order < 0) {
      setError("Display order must be a non-negative whole number.");
      return;
    }
    setBusyImageId(record.image_id);
    setError("");
    setMessage("");
    try {
      const updated = await updateImage(record.image_id, {
        alt_text: draft.altText.trim() || null,
        caption: draft.caption.trim() || null,
        link_url: draft.linkUrl.trim() || null,
        display_order: order,
        device_variant: draft.deviceVariant,
        promo_start_at: fromColomboInput(draft.promoStartAt),
        promo_end_at: fromColomboInput(draft.promoEndAt),
      });
      setRecords((current) =>
        current.map((item) => item.image_id === updated.image_id ? updated : item),
      );
      setWorkshopHeroDrafts((current) => ({
        ...current,
        [updated.image_id]: workshopHeroDraftFromRecord(updated),
      }));
      setMessage("Workshop hero slide updated.");
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update workshop hero slide.",
      );
    } finally {
      setBusyImageId("");
    }
  }

  async function replaceExisting(record: ImageRecord, file: File | null) {
    if (!file || busyImageId) return;
    setBusyImageId(record.image_id);
    setError("");
    setMessage("");
    try {
      const replaced = await replaceImage(record.image_id, file);
      setRecords((current) => current.map((item) =>
        item.image_id === replaced.image_id ? replaced : item,
      ));
      setMessage("Image replaced.");
    } catch (replaceError) {
      setError(replaceError instanceof Error ? replaceError.message : "Unable to replace image.");
    } finally {
      setBusyImageId("");
    }
  }

  async function toggleActive(record: ImageRecord) {
    setBusyImageId(record.image_id);
    setError("");
    setMessage("");
    try {
      const updated = await updateImage(record.image_id, { is_active: !record.is_active });
      setRecords((current) => current.map((item) =>
        item.image_id === updated.image_id ? updated : item,
      ));
      setMessage(updated.is_active ? "Image activated." : "Image deactivated.");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update image.");
    } finally {
      setBusyImageId("");
    }
  }

  async function remove(record: ImageRecord) {
    if (!window.confirm(`Delete "${record.alt_text || record.file_name}"?`)) return;
    setBusyImageId(record.image_id);
    setError("");
    setMessage("");
    try {
      await deleteImage(record.image_id);
      setRecords((current) => current.filter((item) => item.image_id !== record.image_id));
      setMessage("Image deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete image.");
    } finally {
      setBusyImageId("");
    }
  }

  return (
    <section className="page-card entity-image-manager">
      <div className="section-header">
        <div>
          <h2>Manage entity images</h2>
          <p>Upload a preview, then save it to the shared Supabase image service.</p>
        </div>
      </div>
      <div className="entity-image-manager-filters">
        <label>
          Entity type
          <input value={entityType} onChange={(event) => setEntityType(event.target.value)} />
        </label>
        <label>
          {category === "homepage"
            ? "Homepage section / tile"
            : isWorkshopHero
              ? "Related product ID (optional)"
              : "Entity ID / section key"}
          {category === "homepage" ? (
            <select value={entityId} onChange={(event) => setEntityId(event.target.value)}>
              <option value="">Select a homepage tile</option>
              {entityId && !HOMEPAGE_SECTIONS.some((section) => section.id === entityId) ? (
                <option value={entityId}>Existing section ({entityId})</option>
              ) : null}
              {HOMEPAGE_SECTIONS.map((section) => (
                <option key={section.id} value={section.id}>{section.label}</option>
              ))}
            </select>
          ) : (
            <input value={entityId} onChange={(event) => setEntityId(event.target.value)} />
          )}
        </label>
        <label>
          Image category
          <select
            value={category}
            onChange={(event) => {
              const nextCategory = event.target.value as ImageCategory;
              if (
                (nextCategory === "homepage" || nextCategory === "workshop_hero") &&
                category !== nextCategory
              ) {
                setEntityId("");
              }
              setCategory(nextCategory);
              setEntityType(DEFAULT_ENTITY_TYPE[nextCategory]);
            }}
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>
      {category !== "product_gallery" ? (
        <label className="entity-image-manager-alt">
          Alt text
          <input value={altText} onChange={(event) => setAltText(event.target.value)} />
        </label>
      ) : null}
      {previewUrl ? (
        <div className="entity-image-upload-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Selected image preview" />
          <button type="button" className="btn btn-outline" onClick={() => chooseFile(null)}>Cancel preview</button>
        </div>
      ) : null}
      <div className="entity-image-manager-upload">
        <label className="btn btn-outline">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="image-uploader-input"
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            disabled={busy || (!isWorkshopHero && !entityId.trim())}
          />
          Choose image
        </label>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void uploadSelected()}
          disabled={!selectedFile || busy || (!isWorkshopHero && !entityId.trim())}
        >
          {busy ? "Saving..." : records.some((record) => record.category === category) &&
            category !== "product_gallery" && category !== "misc" &&
            !isWorkshopHero ? "Replace image" : "Upload image"}
        </button>
        {!entityId.trim() && !isWorkshopHero ? (
          <span>Enter an entity ID to manage its images.</span>
        ) : null}
      </div>
      {isWorkshopHero ? (
        <div className="workshop-hero-upload-fields">
          <label>
            Caption
            <input value={caption} onChange={(event) => setCaption(event.target.value)} />
          </label>
          <label>
            Slide link
            <input
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="/products/ITEM000019"
            />
          </label>
          <label>
            Device
            <select
              value={deviceVariant}
              onChange={(event) => setDeviceVariant(event.target.value as DeviceVariant)}
            >
              <option value="all">All devices</option>
              <option value="desktop">Desktop</option>
              <option value="mobile">Mobile</option>
            </select>
          </label>
          <label>
            Display order
            <input
              type="number"
              min="0"
              step="1"
              value={records.reduce((max, record) => Math.max(max, record.display_order), -1) + 1}
              readOnly
            />
          </label>
          <label>
            Starts (Asia/Colombo)
            <input
              type="datetime-local"
              value={promoStartAt}
              onChange={(event) => setPromoStartAt(event.target.value)}
            />
          </label>
          <label>
            Ends (Asia/Colombo)
            <input
              type="datetime-local"
              value={promoEndAt}
              onChange={(event) => setPromoEndAt(event.target.value)}
            />
          </label>
        </div>
      ) : null}
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {message ? <p className="form-success-text" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading images...</p> : null}
      {!loading && (entityId.trim() || isWorkshopHero) && !records.length ? (
        <p className="empty-state">No images are registered for this entity.</p>
      ) : null}
      <div className="entity-image-records">
        {records.map((record) => (
          <article className="entity-image-record" key={record.image_id}>
            <ManagedImage
              src={record.public_url}
              alt={record.alt_text || record.file_name}
              width={160}
              height={120}
            />
            <div className="entity-image-record-info">
              <strong>{record.alt_text || record.file_name}</strong>
              <small>{record.category} · {record.device_variant} · order {record.display_order}</small>
              <span className={record.is_active ? "status-active" : "status-inactive"}>
                {record.is_active ? "Active" : "Inactive"}
              </span>
            </div>
            {isWorkshopHero ? (
              <div className="workshop-hero-record-fields">
                {(() => {
                  const draft =
                    workshopHeroDrafts[record.image_id] ??
                    workshopHeroDraftFromRecord(record);
                  return (
                    <>
                      <label>
                        Headline / alt text
                        <input
                          value={draft.altText}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "altText", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        Caption
                        <input
                          value={draft.caption}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "caption", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        Slide link
                        <input
                          value={draft.linkUrl}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "linkUrl", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        Display order
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={draft.displayOrder}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "displayOrder", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        Device
                        <select
                          value={draft.deviceVariant}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(
                              record,
                              "deviceVariant",
                              event.target.value,
                            )
                          }
                        >
                          <option value="all">All devices</option>
                          <option value="desktop">Desktop</option>
                          <option value="mobile">Mobile</option>
                        </select>
                      </label>
                      <label>
                        Starts (Asia/Colombo)
                        <input
                          type="datetime-local"
                          value={draft.promoStartAt}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "promoStartAt", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        Ends (Asia/Colombo)
                        <input
                          type="datetime-local"
                          value={draft.promoEndAt}
                          onChange={(event) =>
                            updateWorkshopHeroDraft(record, "promoEndAt", event.target.value)
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-small-outline"
                        onClick={() => void saveWorkshopHeroMetadata(record)}
                        disabled={Boolean(busyImageId)}
                      >
                        {busyImageId === record.image_id ? "Saving..." : "Save slide details"}
                      </button>
                    </>
                  );
                })()}
              </div>
            ) : null}
            <div className="entity-image-record-actions">
              <label className="btn btn-small-outline">
                <input
                  type="file"
                  accept="image/*"
                  className="image-uploader-input"
                  onChange={(event) => {
                    void replaceExisting(record, event.target.files?.[0] ?? null);
                    event.currentTarget.value = "";
                  }}
                  disabled={Boolean(busyImageId)}
                />
                {busyImageId === record.image_id ? "Working..." : "Replace"}
              </label>
              <button
                type="button"
                className="btn btn-small-outline"
                onClick={() => void toggleActive(record)}
                disabled={Boolean(busyImageId)}
              >
                {record.is_active ? "Deactivate" : "Activate"}
              </button>
              <button
                type="button"
                className="btn btn-small-outline"
                onClick={() => void remove(record)}
                disabled={Boolean(busyImageId)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
