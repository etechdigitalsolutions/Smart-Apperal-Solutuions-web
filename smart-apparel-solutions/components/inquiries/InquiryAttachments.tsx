"use client";

import { useState } from "react";
import { getInquiryImageUrl, type InquiryImageRecord } from "@/services/inquiryService";
import { useLanguage } from "@/context/LanguageContext";

export default function InquiryAttachments({
  images = [],
}: {
  images?: InquiryImageRecord[];
}) {
  const { translate } = useLanguage();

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

  if (!images.length) return <span>{translate("No images attached")}</span>;

  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) void loadImages();
      }}
    >
      <summary>
        {translate("View")} {images.length}{" "}
        {images.length === 1
          ? translate("attached image")
          : translate("attached images")}
      </summary>
      {loading ? <p role="status">{translate("Loading images...")}</p> : null}
      {error ? <p className="form-error-text" role="alert">{translate(error)}</p> : null}
      {urls.length ? (
        <div className="inquiry-previews">
          {urls.map((url, index) => (
            <a key={`${images[index]?.storage_path}-${index}`} href={url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`${translate("Service inquiry attachment")} ${index + 1}`} />
              <span>{translate("Open image")}</span>
            </a>
          ))}
        </div>
      ) : null}
    </details>
  );
}
