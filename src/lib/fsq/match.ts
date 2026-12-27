/**
 * Decide whether a Foursquare place is one we already have. Pure functions, no I/O.
 *
 * Rules (each tested in match.test.ts):
 * - Within NEAR metres, names that are alike (Dice similarity of letter pairs >= NAME_ALIKE).
 * - Within FAR metres, the same name (>= NAME_SAME), or the same phone number, or the same website.
 * Of several candidates the most alike name wins, then the nearest.
 */
import { slugify } from "@/lib/osm/normalise";

export const NEAR_METRES = 100;
export const FAR_METRES = 250;
export const NAME_ALIKE = 0.5;
export const NAME_SAME = 0.85;

export interface Candidate {
  id: string;
  name: string;
  lon: number;
  lat: number;
  phone: string | null;
  website: string | null;
}

export interface Probe {
  name: string;
  lon: number;
  lat: number;
  phone: string | null;
  website: string | null;
}

/** Great-circle distance in metres. */
export function distanceMetres(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Words that say what kind of place it is rather than which one. */
const FILLER = new Set([
  "the",
  "and",
  "cafe",
  "restaurant",
  "eatery",
  "bar",
  "kitchen",
  "takeaway",
  "takeaways",
  "nz",
  "ltd",
  "limited",
  "co",
]);

export function nameKey(name: string): string {
  const words = slugify(name).split("-").filter(Boolean);
  const kept = words.filter((w) => !FILLER.has(w));
  return (kept.length ? kept : words).join("");
}

/** Dice coefficient over letter pairs of the name keys: 1 for the same name, 0 for nothing shared. */
export function nameSimilarity(a: string, b: string): number {
  const x = nameKey(a);
  const y = nameKey(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const pairs = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const px = pairs(x);
  const py = pairs(y);
  let shared = 0;
  for (const [k, n] of px) shared += Math.min(n, py.get(k) ?? 0);
  return (2 * shared) / (x.length - 1 + (y.length - 1));
}

/** Digits only, with a leading NZ country code turned into the trunk 0: "+64 9 123 4567" -> "091234567". */
export function phoneKey(phone: string | null): string | null {
  if (!phone) return null;
  let d = phone.split(/[;,]/)[0].replace(/\D/g, "");
  if (d.startsWith("64")) d = "0" + d.slice(2);
  return d.length >= 7 ? d : null;
}

/** Host without "www.", lower case: "https://www.Example.co.nz/menu" -> "example.co.nz". */
export function websiteKey(website: string | null): string | null {
  if (!website) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(website) ? website : `https://${website}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    // Shared hosts say nothing about which place it is.
    if (/(^|\.)(facebook|instagram|google|ubereats|menulog|doordash|linktr)\.[a-z.]+$/.test(host))
      return null;
    return host || null;
  } catch {
    return null;
  }
}

export function findMatch<C extends Candidate>(probe: Probe, candidates: C[]): C | null {
  const phone = phoneKey(probe.phone);
  const site = websiteKey(probe.website);
  let best: { c: C; sim: number; d: number } | null = null;
  for (const c of candidates) {
    const d = distanceMetres(probe, c);
    if (d > FAR_METRES) continue;
    const sim = nameSimilarity(probe.name, c.name);
    const ok =
      (d <= NEAR_METRES && sim >= NAME_ALIKE) ||
      sim >= NAME_SAME ||
      (phone !== null && phone === phoneKey(c.phone)) ||
      (site !== null && site === websiteKey(c.website));
    if (!ok) continue;
    if (!best || sim > best.sim || (sim === best.sim && d < best.d)) best = { c, sim, d };
  }
  return best?.c ?? null;
}
