/** Pure helpers for the place map; the component lives in src/components/PlaceMap.tsx. */

export type MapPoint = { id: string; name: string; lng: number; lat: number };
export type Bounds = [[number, number], [number, number]];

const valid = (p: { lng: unknown; lat: unknown }) =>
  typeof p.lng === "number" &&
  typeof p.lat === "number" &&
  Number.isFinite(p.lng) &&
  Number.isFinite(p.lat) &&
  Math.abs(p.lng) <= 180 &&
  Math.abs(p.lat) <= 90;

/** Places that can be drawn: coordinates present and in range. */
export function toPoints(
  rows: { shortId: string; name: string; lng: number | null; lat: number | null }[],
): MapPoint[] {
  return rows.filter(valid).map((r) => ({ id: r.shortId, name: r.name, lng: r.lng!, lat: r.lat! }));
}

/** South-west and north-east corners around the points, or null with none. */
export function boundsOf(points: MapPoint[]): Bounds | null {
  if (points.length === 0) return null;
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  return [
    [w, s],
    [e, n],
  ];
}
