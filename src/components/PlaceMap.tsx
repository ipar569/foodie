"use client";

/**
 * "Show map" toggle. The map code loads on click (docs/adr/0002-maps.md), so first load
 * and LCP are unchanged. Draws only our own places; tile attribution stays on the map.
 */
import dynamic from "next/dynamic";
import { useState } from "react";
import type { MapPoint } from "@/lib/map";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse bg-stone-100" aria-label="Loading map" />,
});

export function PlaceMap({ points }: { points: MapPoint[] }) {
  const [open, setOpen] = useState(false);
  if (points.length === 0) return null;
  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="rounded-full border border-stone-200 px-3 py-1 text-sm text-stone-700 hover:border-orange-400"
      >
        {open ? "Hide map" : "Show map"}
      </button>
      {open && (
        <div className="mt-3 overflow-hidden rounded-xl border border-stone-200">
          <MapView points={points} />
        </div>
      )}
    </div>
  );
}
