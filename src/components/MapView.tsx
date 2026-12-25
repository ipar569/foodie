"use client";

/**
 * The map itself. Imported only through PlaceMap's next/dynamic call, so maplibre-gl
 * (about 1 MB) is never in the page's first load.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import { Map as MlMap, Marker, Popup, setWorkerUrl } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { MAP_STYLE_URL } from "@/config/map";
import { boundsOf, type MapPoint } from "@/lib/map";

// MapLibre finds its worker next to its own file, which the bundler renames. Point it at the
// worker explicitly; Turbopack copies the referenced file into the build and rewrites this URL.
setWorkerUrl(new URL("../../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

export default function MapView({ points }: { points: MapPoint[] }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bounds = boundsOf(points);
    if (!el.current || !bounds) return;
    const map = new MlMap({
      container: el.current,
      style: MAP_STYLE_URL,
      bounds,
      fitBoundsOptions: { padding: 40, maxZoom: 16 },
    });
    for (const p of points) {
      const popup = new Popup({ offset: 24 }).setText(p.name);
      new Marker({ color: "#ea580c" }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
    }
    return () => map.remove();
  }, [points]);

  return <div ref={el} className="h-80 w-full" data-testid="map" />;
}
