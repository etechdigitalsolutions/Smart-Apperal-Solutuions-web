"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Tag } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/lib/utils/helpers";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Product } from "@/types";

function remainingTime(end: number, now: number) {
  const remaining = Math.max(0, end - now);
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60),
  };
}

export default function FlashDealCard({ product, endsAt }: { product: Product; endsAt: string }) {
  const { language, translate } = useLanguage();
  const [now, setNow] = useState<number | null>(null);
  const ends = Date.parse(endsAt);
  const savings = (product.comparePrice ?? product.price) - product.price;
  const discount = Math.round((savings / (product.comparePrice ?? product.price)) * 100);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const time = now === null ? null : remainingTime(ends, now);
  const image = product.images[0] || "/images/logo/smart-apperal-logo.png";

  return (
    <article className="flash-deal-card">
      <Link href={`/products/${product.slug}`} className="flash-deal-image" aria-label={product.name}>
        <ManagedImage src={image} alt={product.name} fill sizes="(max-width: 640px) 78vw, 25vw" />
        <span className="flash-deal-discount"><Tag size={13} aria-hidden="true" /> {discount}% off</span>
      </Link>
      <div className="flash-deal-content">
        <span className="flash-deal-brand">{product.brand}</span>
        <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
        <div className="flash-deal-prices">
          <strong>{formatCurrency(product.price, "LKR", language)}</strong>
          <del>{formatCurrency(product.comparePrice ?? product.price, "LKR", language)}</del>
        </div>
        <p className="flash-deal-saving">Save {formatCurrency(savings, "LKR", language)}</p>
        <div className="flash-deal-timer" aria-live="off" aria-label="Time remaining in this promotion">
          {time ? (
            <>
              {time.days ? <span><b>{time.days}</b><small>d</small></span> : null}
              <span><b>{String(time.hours).padStart(2, "0")}</b><small>h</small></span>
              <span><b>{String(time.minutes).padStart(2, "0")}</b><small>m</small></span>
              <span><b>{String(time.seconds).padStart(2, "0")}</b><small>s</small></span>
            </>
          ) : <span className="flash-deal-timer-placeholder">-- : -- : --</span>}
        </div>
        <Link href={`/products/${product.slug}`} className="flash-deal-buy">
          {translate("Buy now")} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
