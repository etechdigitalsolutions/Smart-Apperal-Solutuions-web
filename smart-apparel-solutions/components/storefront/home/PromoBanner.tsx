import Link from "next/link";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";
import type { ManagedPromotion } from "@/services/imageService";
import ManagedImage from "@/components/ui/ManagedImage";

type Props = {
  promotion: ManagedPromotion;
  variant?: "wide" | "split" | "portrait";
  imageDimensions?: { width: number; height: number };
};

function hasReadableTitle(value: string) {
  return Boolean(value.trim()) &&
    !/^(promotion|current promotion|hero banner|banner)$/i.test(value.trim()) &&
    !/(?:^|[-_])(desktop|mobile)$/i.test(value.trim());
}

export default function PromoBanner({ promotion, variant = "wide", imageDimensions }: Props) {
  const image = promotion.desktop || promotion.mobile;
  const imageRatio = imageDimensions && imageDimensions.height > 0
    ? imageDimensions.width / imageDimensions.height
    : null;
  const isUltrawide = variant === "wide" && imageRatio !== null && imageRatio > 6;
  const title = hasReadableTitle(promotion.name) ? promotion.name : null;
  const imageAlt = hasReadableTitle(promotion.alt)
    ? promotion.alt
    : "Featured workshop equipment";
  const linkLabel = title || "Explore featured equipment";
  const content = (
    <>
      {image ? (
        <ManagedImage
          src={image}
          alt={imageAlt}
          fill
          sizes="(max-width: 700px) 100vw, 50vw"
        />
      ) : (
        <span className="promo-image-placeholder" aria-hidden="true">
          <ImageIcon size={28} strokeWidth={1.4} />
          <span>Campaign image</span>
        </span>
      )}
      {title || promotion.href ? (
        <>
          <span className="promo-banner-shade" />
          <span className="promo-banner-copy">
            {title ? <strong>{title}</strong> : null}
            {promotion.href ? (
              <span className="promo-banner-cta">
                Explore offer <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            ) : null}
          </span>
        </>
      ) : null}
    </>
  );

  return (
    <article
      className={`promo-banner promo-banner-${variant}${isUltrawide ? " is-ultrawide" : ""}`}
      style={isUltrawide ? { aspectRatio: String(imageRatio) } : undefined}
    >
      {promotion.href.startsWith("/") ? (
        <Link href={promotion.href} aria-label={linkLabel}>{content}</Link>
      ) : promotion.href ? (
        <a href={promotion.href} aria-label={linkLabel}>{content}</a>
      ) : (
        <div>{content}</div>
      )}
    </article>
  );
}
