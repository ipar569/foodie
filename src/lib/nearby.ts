/**
 * "Near you" (M1-13): checking what the browser sends. The position comes in a POST body, never
 * the URL, so it stays out of logs and history; it is rounded to about 100 m before use, which
 * is all the ranking needs and lets answers be cached per rounded spot. Nothing is stored.
 */

/** Places within this distance count as near. */
export const NEAR_RADIUS_M = 3000;
/** The widget's size, and the most the full page asks for. */
export const NEAR_WIDGET_SIZE = 5;
export const NEAR_MAX = 30;

export type NearbyRequest =
  { ok: true; lat: number; lon: number; limit: number } | { ok: false; error: string };

/** Three decimals: about 110 m of latitude. */
const round = (n: number) => Math.round(n * 1000) / 1000;

export function parseNearbyRequest(body: unknown): NearbyRequest {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const { lat, lon } = b;
  if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon))
    return { ok: false, error: "lat and lon must be numbers" };
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180)
    return { ok: false, error: "lat or lon out of range" };
  const limit = b.limit === undefined ? NEAR_WIDGET_SIZE : b.limit;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > NEAR_MAX)
    return { ok: false, error: `limit must be a whole number from 1 to ${NEAR_MAX}` };
  // -0 would make a different cache key from 0 for the same spot.
  return { ok: true, lat: round(lat) || 0, lon: round(lon) || 0, limit };
}

/** "350 m", "1.2 km": metres under a kilometre, else kilometres to one decimal. */
export function formatDistance(metres: number, locale = "en-NZ"): string {
  const tens = Math.round(metres / 10) * 10;
  if (tens < 1000) return `${tens || 10} m`;
  return `${(metres / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
}
