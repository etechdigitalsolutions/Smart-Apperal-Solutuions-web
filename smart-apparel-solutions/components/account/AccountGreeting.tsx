"use client";

import { useEffect, useState } from "react";

export function getSriLankaGreeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Colombo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date),
  );

  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function AccountGreeting({ firstName }: { firstName: string }) {
  const [greeting, setGreeting] = useState<string>("Hello");

  useEffect(() => {
    const update = () => setGreeting(getSriLankaGreeting());
    update();

    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <h1 className="text-3xl font-bold tracking-tight text-slate-900">
      {greeting}, {firstName}
    </h1>
  );
}
