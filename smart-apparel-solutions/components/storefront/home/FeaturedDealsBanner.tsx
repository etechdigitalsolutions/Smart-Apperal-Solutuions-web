
"use client";

import { useEffect, useState } from "react";

type Campaign = {
  title: string;
  subtitle: string;
  promo_start_at: string | null;
  promo_end_at: string | null;
};

type Countdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function calculateRemaining(target: number, current: number): Countdown {
  const remaining = Math.max(0, target - current);

  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60),
  };
}

export default function FeaturedDealsBanner({
  campaign,
}: {
  campaign: Campaign | null;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (!campaign) return null;

  const start = campaign.promo_start_at
    ? Date.parse(campaign.promo_start_at)
    : null;

  const end = campaign.promo_end_at
    ? Date.parse(campaign.promo_end_at)
    : null;

  const current = now;

  let target: number | null = end;
  let expired = false;

  if (start !== null && current !== null && current < start) {
    target = start;
  } else if (end !== null && current !== null && current >= end) {
    target = null;
    expired = true;
  }

  const countdown =
    target !== null && current !== null
      ? calculateRemaining(target, current)
      : null;

  return (
    <section
      className="featured-deals-banner"
      aria-label="Featured products promotion"
    >
      {expired ? (
        <div className="featured-deals-status">
          <strong>Promotion ended</strong>
        </div>
      ) : countdown ? (
        <div className="featured-deals-countdown" aria-live="off">
          {(["days", "hours", "minutes", "seconds"] as const).map(
            (unit) => (
              <span key={unit}>
                <strong>
                  {String(countdown[unit]).padStart(2, "0")}
                </strong>
                <small>{unit}</small>
              </span>
            ),
          )}
        </div>
      ) : null}
    </section>
  );
}
