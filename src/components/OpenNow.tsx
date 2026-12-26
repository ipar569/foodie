"use client";

/**
 * "Open now · closes 3:00 pm", worked out in the browser: the page is cached for an hour,
 * so the server can't know the time. Renders nothing until mounted (no hydration mismatch),
 * then updates every minute.
 */
import { useEffect, useState } from "react";
import { placeHoursStatus, statusText, type HoursStatus, type PlaceHours } from "@/lib/hours";

const TONE: Record<HoursStatus["state"], string> = {
  open: "text-green-700",
  closed: "text-stone-600",
  unknown: "text-amber-700",
};

export function OpenNow({
  hours,
  country,
  city,
  locale,
}: {
  hours: PlaceHours;
  country: string;
  city: string;
  locale: string;
}) {
  const [status, setStatus] = useState<HoursStatus | null>(null);

  useEffect(() => {
    const update = () => setStatus(placeHoursStatus(hours, new Date(), country, city));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [hours, country, city]);

  if (!status) return <span className="inline-block h-5" aria-hidden />;
  return <span className={`font-medium ${TONE[status.state]}`}>{statusText(status, locale)}</span>;
}
