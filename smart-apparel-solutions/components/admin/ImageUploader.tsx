"use client";

import { useEffect, useRef, useState } from "react";
import { uploadImage } from "@/services/imageService";
import type { DeviceVariant, ImageCategory, ImageRecord } from "@/types/images";

type Props = {
  category: ImageCategory;
  entityId?: string;
  entityType?: string;
  altText?: string;
  caption?: string;
  linkUrl?: string;
  deviceVariant?: DeviceVariant;
  displayOrder?: number;
  promoStartAt?: string | null;
  promoEndAt?: string | null;
  label?: string;
  accept?: string;
  onUploaded?: (image: ImageRecord) => void;
  onError?: (message: string) => void;
};

export default function ImageUploader({
  category,
  entityId,
  entityType,
  altText = "",
  caption,
  linkUrl,
  deviceVariant = "all",
  displayOrder,
  promoStartAt,
  promoEndAt,
  label = "Choose image",
  accept = "image/*",
  onUploaded,
  onError,
}: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    setSelectedFile(file);
    setPreview(file ? URL.createObjectURL(file) : null);
    setMessage("");
    setHasError(false);
  }

  async function handleUpload() {
    if (!selectedFile || uploading) return;
    setUploading(true);
    setMessage("");
    setHasError(false);
    try {
      const image = await uploadImage(selectedFile, {
        category,
        entityId,
        entityType,
        altText: altText || selectedFile.name.replace(/\.[^.]+$/, ""),
        caption,
        linkUrl,
        deviceVariant,
        displayOrder,
        promoStartAt,
        promoEndAt,
      });
      setMessage("Image uploaded successfully.");
      setSelectedFile(null);
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
      onUploaded?.(image);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Image upload failed.";
      setMessage(errorMessage);
      setHasError(true);
      onError?.(errorMessage);
    } finally {
      setUploading(false);
    }
  }

  function cancelPreview() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setSelectedFile(null);
    setMessage("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="image-uploader">
      {preview ? (
        <div className="image-uploader-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected image preview" />
        </div>
      ) : null}
      <label className="image-uploader-label">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="image-uploader-input"
          onChange={handleChange}
          disabled={uploading}
        />
        <span className="btn btn-outline">{label}</span>
      </label>
      {selectedFile ? (
        <div className="image-uploader-actions">
          <button type="button" className="btn btn-primary" onClick={() => void handleUpload()} disabled={uploading}>
            {uploading ? "Uploading..." : "Upload image"}
          </button>
          <button type="button" className="btn btn-outline" onClick={cancelPreview} disabled={uploading}>
            Cancel
          </button>
        </div>
      ) : null}
      {message ? (
        <p className={hasError ? "form-error-text" : "form-success-text"} role={hasError ? "alert" : "status"}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
