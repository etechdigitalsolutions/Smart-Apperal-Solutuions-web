"use client";

import { useEffect, useState } from "react";

type Campaign = {
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
};

type Countdown = { days: number; hours: number; minutes: number; seconds: number };

function calculateRemaining(target: number, current: number): Countdown {
  const remaining = Math.max(0, target - current);
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60),
  };
}

export default function FeaturedDealsBanner({ campaign }: { campaign: Campaign | null }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (!campaign) return null;

  const start = campaign.promo_start_at ? Date.parse(campaign.promo_start_at) : null;
  const end = campaign.promo_end_at ? Date.parse(campaign.promo_end_at) : null;
  const current = now;
  let state: "active" | "upcoming" | "expired" = "active";
  let target: number | null = end;
  if (start && current !== null && current < start) {
    state = "upcoming";
    target = start;
  } else if (end && current !== null && current >= end) {
    state = "expired";
    target = null;
  }

  const countdown = target && current !== null ? calculateRemaining(target, current) : null;

  return (
    <section className="featured-deals-banner" aria-label="Featured products promotion">
      <div className="featured-deals-copy">
        <p>Featured deals</p>
        <h2>{campaign.title || "Featured Products"}</h2>
        <span>{campaign.subtitle || "Discover exclusive deals and special prices on selected products."}</span>
      </div>
      {state === "upcoming" ? (
        <div className="featured-deals-status">
          <strong>Promotion starting soon</strong>
        </div>
      ) : state === "expired" ? (
        <div className="featured-deals-status">
          <strong>Promotion ended</strong>
        </div>
      ) : countdown ? (
        <div className="featured-deals-countdown" aria-live="polite">
          {(["days", "hours", "minutes", "seconds"] as const).map((unit) => (
            <span key={unit}>
              <strong>{String(countdown[unit]).padStart(2, "0")}</strong>
              <small>{unit}</small>
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
