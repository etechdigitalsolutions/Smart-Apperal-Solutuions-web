"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ManagedImage from "@/components/ui/ManagedImage";
import type { ImageRecord } from "@/types/images";

export default function FacebookFlyersSlider({ flyers }: { flyers: ImageRecord[] }) {
  const [active, setActive] = useState(0);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    if (flyers.length < 2) return;
    const interval = window.setInterval(() => {
      setActive((current) => (current + 1) % flyers.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [flyers.length]);

  if (!flyers.length) return null;
  const previous = () => setActive((current) => (current - 1 + flyers.length) % flyers.length);
  const next = () => setActive((current) => (current + 1) % flyers.length);
  const flyer = flyers[active % flyers.length];

  return (
    <div
      className="facebook-flyers-slider"
      aria-label="Facebook promotional flyers"
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return;
        const end = event.changedTouches[0]?.clientX ?? touchStart.current;
        const distance = end - touchStart.current;
        if (Math.abs(distance) > 45) {
          if (distance < 0) next();
          else previous();
        }
        touchStart.current = null;
      }}
    >
      <ManagedImage
        src={flyer.public_url || ""}
        alt={flyer.alt_text || flyer.caption || "Facebook promotional flyer"}
        width={900}
        height={900}
        className="facebook-flyer-image"
      />
      {flyers.length > 1 ? (
        <>
          <button type="button" className="facebook-flyer-control is-prev" onClick={previous} aria-label="Previous flyer">
            <ChevronLeft size={20} />
          </button>
          <button type="button" className="facebook-flyer-control is-next" onClick={next} aria-label="Next flyer">
            <ChevronRight size={20} />
          </button>
          <div className="facebook-flyer-dots" aria-label="Choose flyer">
            {flyers.map((item, index) => (
              <button
                type="button"
                key={item.image_id}
                className={index === active % flyers.length ? "is-active" : ""}
                onClick={() => setActive(index)}
                aria-label={`Show flyer ${index + 1}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
