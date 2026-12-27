"use client";

/**
 * List or map of the same results. The list is rendered on the server and passed in; the map code
 * loads only when the map is chosen (docs/adr/0002-maps.md), so first load is unchanged.
 */
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import type { MapPoint } from "@/lib/map";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse bg-stone-100" aria-label="Loading map" />,
});

type View = "list" | "map";

export function ResultsView({ points, children }: { points: MapPoint[]; children: ReactNode }) {
  const [view, setView] = useState<View>("list");
  const button = (v: View, label: string) => (
    <button
      type="button"
      aria-pressed={view === v}
      onClick={() => setView(v)}
      className={`px-4 py-1.5 text-sm transition ${
        view === v ? "bg-brand text-white" : "text-stone-700 hover:bg-orange-50"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mt-6">
      {points.length > 0 && (
        <div
          role="group"
          aria-label="Show results as"
          className="inline-flex overflow-hidden rounded-full border border-line"
        >
          {button("list", "List")}
          {button("map", "Map")}
        </div>
      )}
      {view === "map" && points.length > 0 ? (
        <div className="mt-4 overflow-hidden rounded-xl border border-line">
          <MapView points={points} />
        </div>
      ) : (
        children
      )}
    </div>
  );
}
