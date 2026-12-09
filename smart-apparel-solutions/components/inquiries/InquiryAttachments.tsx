"use client";

import { useState } from "react";
import { getInquiryImageUrl, type InquiryImageRecord } from "@/services/inquiryService";

export default function InquiryAttachments({
  images = [],
}: {
  images?: InquiryImageRecord[];
}) {
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadImages() {
    if (loading || urls.length || !images.length) return;
    setLoading(true);
    setError("");
    try {
      const signedUrls = await Promise.all(
        images.map((image) => getInquiryImageUrl(image.storage_path)),
      );
      setUrls(signedUrls);
    } catch {
      setError("Unable to load attached images. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!images.length) return <span>No images attached</span>;

  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) void loadImages();
      }}
    >
      <summary>View {images.length} attached image{images.length === 1 ? "" : "s"}</summary>
      {loading ? <p role="status">Loading images...</p> : null}
      {error ? <p className="form-error-text" role="alert">{error}</p> : null}
      {urls.length ? (
        <div className="inquiry-previews">
          {urls.map((url, index) => (
            <a key={`${images[index]?.storage_path}-${index}`} href={url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Service inquiry attachment ${index + 1}`} />
              <span>Open image</span>
            </a>
          ))}
        </div>
      ) : null}
    </details>
  );
}
