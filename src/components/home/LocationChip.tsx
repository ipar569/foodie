"use client";

/**
 * The home page's location chip: pick a city, or "Near me", which asks the browser for the
 * visitor's position (only when they press it) and picks the nearest live city. The position
 * never leaves the browser.
 */
import { useId, useState } from "react";
import { homeHref, liveCities, nearestCity, type HomeCity } from "@/lib/home";

export function LocationChip({ city, onPick }: { city: HomeCity; onPick?: (c: HomeCity) => void }) {
  const selectId = useId();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const cities = liveCities();
  const key = (c: { country: string; city: string }) => `${c.country}/${c.city}`;
  const pick = (c: HomeCity) => {
    onPick?.(c);
    // A full page load, not router.push: each city's home is prerendered from its own route
    // (the proxy rewrites `/?city=`), and the client router would reuse the page it has for a
    // change of query string alone. The page comes straight from the cache, so the load is quick.
    window.location.assign(homeHref(c));
  };

  function nearMe() {
    if (!("geolocation" in navigator)) {
      setStatus("Your browser can't share your location. Pick a city instead.");
      return;
    }
    setBusy(true);
    setStatus("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        const near = nearestCity({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        if (!near) {
          setStatus(`Foodie isn't near you yet. Showing ${city.name}.`);
          return;
        }
        setStatus(
          near.city === city.city ? `You're in ${near.name}.` : `Showing ${near.name}, nearest to you.`,
        );
        if (key(near) !== key(city)) pick(near);
      },
      () => {
        setBusy(false);
        setStatus("Couldn't get your location. Pick a city instead.");
      },
      { maximumAge: 10 * 60_000, timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-3 pr-1 text-sm text-body">
        <span aria-hidden>📍</span>
        <label htmlFor={selectId} className="sr-only">
          City
        </label>
        <select
          id={selectId}
          value={key(city)}
          onChange={(e) => {
            const next = cities.find((c) => key(c) === e.target.value);
            if (next) pick(next);
          }}
          className="rounded-full bg-transparent py-1 pr-2 font-medium text-ink focus:outline-none focus:ring-2 focus:ring-orange-200"
        >
          {cities.map((c) => (
            <option key={key(c)} value={key(c)}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={nearMe}
        disabled={busy}
        className="rounded-full border border-line px-3 py-1.5 text-sm text-stone-700 hover:border-orange-400 disabled:opacity-60"
      >
        Near me
      </button>
      <p role="status" className="text-sm text-muted">
        {status}
      </p>
    </div>
  );
}
