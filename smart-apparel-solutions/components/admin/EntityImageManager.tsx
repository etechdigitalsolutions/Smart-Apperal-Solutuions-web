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
import type { ImageCategory, ImageRecord } from "@/types/images";

const CATEGORY_OPTIONS: Array<{ value: ImageCategory; label: string }> = [
  { value: "product", label: "Product primary" },
  { value: "product_gallery", label: "Product gallery" },
  { value: "product_thumbnail", label: "Product thumbnail" },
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
  misc: "",
};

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

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const loadImages = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!entityType || !entityId.trim()) {
      setRecords([]);
      setLoading(false);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await listImages({
        entityType,
        entityId: entityId.trim(),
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
  }, [entityId, entityType]);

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
    if (!selectedFile || !entityId.trim() || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const existing = records.find((record) => record.category === category);
      if (existing && category !== "product_gallery" && category !== "misc") {
        await replaceImage(existing.image_id, selectedFile);
      } else {
        const nextDisplayOrder = records
          .filter((record) => record.category === category)
          .reduce((max, record) => Math.max(max, record.display_order), -1) + 1;
        await uploadImage(selectedFile, {
          category,
          entityType: entityType || DEFAULT_ENTITY_TYPE[category],
          entityId: entityId.trim(),
          altText: altText.trim() || selectedFile.name.replace(/\.[^.]+$/, ""),
          displayOrder: nextDisplayOrder,
        });
      }
      chooseFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Image saved.");
      await loadImages();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to save image.");
    } finally {
      setBusy(false);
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
          {category === "homepage" ? "Homepage section / tile" : "Entity ID / section key"}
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
              if (nextCategory === "homepage" && category !== "homepage") {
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
            disabled={busy || !entityId.trim()}
          />
          Choose image
        </label>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void uploadSelected()}
          disabled={!selectedFile || busy || !entityId.trim()}
        >
          {busy ? "Saving..." : records.some((record) => record.category === category) &&
            category !== "product_gallery" && category !== "misc" ? "Replace image" : "Upload image"}
        </button>
        {!entityId.trim() ? <span>Enter an entity ID to manage its images.</span> : null}
      </div>
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {message ? <p className="form-success-text" role="status">{message}</p> : null}
      {loading ? <p role="status">Loading images...</p> : null}
      {!loading && entityId.trim() && !records.length ? (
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
