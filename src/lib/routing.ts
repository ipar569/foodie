/**
 * Decisions src/proxy.ts makes before a page renders, kept here as a plain function so it can be
 * unit tested. Only static config is used: the proxy must stay fast and never touch the database.
 */
import { getCity, getCountry } from "@/config/regions";
import { cuisineHref, dishHref } from "@/lib/links";
import { listsForCity } from "@/lib/editorial";
import { EDITORIAL_LISTS } from "@/lib/editorial/lists";
import { cleanSlug } from "@/lib/slug";

/**
 * First path segments that are not a country: routes and metadata files at the top of src/app.
 * A test checks this stays in step with src/app.
 */
export const RESERVED_TOP_LEVEL = new Set([
  "_next",
  "api",
  "near",
  "place",
  "search",
  "sitemaps",
  "sitemap.xml",
  "robots.txt",
  "favicon.ico",
  "opengraph-image",
  "twitter-image",
  "icon",
  "apple-icon",
  "manifest.webmanifest",
]);

/**
 * Where the proxy rewrites a "not found": deeper than any route (a test checks), so no route
 * matches it and Next answers with src/app/not-found.tsx and status 404.
 */
export const NOT_FOUND_PATH = "/_/_/_/_/_/not-found";

const FILTER_SEGMENTS = new Set(["cuisine", "dish"]);
/**
 * City pages at the suburb's depth: `/nz/auckland/new`, `/nz/auckland/lists`. They win over a
 * suburb with the same slug, so the OSM import never gives a suburb one of these (src/lib/osm).
 */
export const CITY_SECTIONS = new Set(["new", "lists"]);

export type RouteDecision = { redirect: string } | { notFound: true } | null;

/**
 * - Old filter URLs (`/nz/auckland?cuisine=japanese`, `?dish=ramen`) move to their own pages.
 * - An unknown country, or a city that isn't live, is a real 404. Rendered pages can only send a
 *   "not found" page with status 200 once streaming has started (Cache Components).
 * - Anything else: null, render as usual.
 */
export function routeDecision(pathname: string, search: URLSearchParams): RouteDecision {
  const segs = pathname.split("/").filter(Boolean);
  if (segs.length === 0 || RESERVED_TOP_LEVEL.has(segs[0])) return null;

  const country = getCountry(segs[0]);
  if (!country) return { notFound: true };
  if (segs.length === 1) return null;

  const city = getCity(segs[0], segs[1]);
  if (!city?.live) return { notFound: true };
  const ref = { country: country.code, city: city.slug };

  if (segs.length === 2) {
    // A dish is the more specific of the two, if an old link somehow had both.
    const dish = cleanSlug(search.get("dish"));
    const cuisine = cleanSlug(search.get("cuisine"));
    const to = dish ? dishHref(ref, dish) : cuisine ? cuisineHref(ref, cuisine) : null;
    if (!to) return null;
    const page = search.get("page");
    return { redirect: page && /^[1-9]\d{0,5}$/.test(page) && page !== "1" ? `${to}?page=${page}` : to };
  }
  // /<country>/<city>/<suburb>, /<country>/<city>/new, /<country>/<city>/lists
  if (segs.length === 3) return FILTER_SEGMENTS.has(segs[2]) ? { notFound: true } : null;
  // /<country>/<city>/cuisine/<slug>, /<country>/<city>/dish/<slug>
  if (segs.length === 4 && FILTER_SEGMENTS.has(segs[2])) return null;
  // /<country>/<city>/lists/<slug>: the lists are bundled, so an unknown one is known here.
  if (segs.length === 4 && segs[2] === "lists") {
    const slug = cleanSlug(segs[3]);
    const known = slug && listsForCity(EDITORIAL_LISTS, ref.country, ref.city).some((l) => l.slug === slug);
    return known ? null : { notFound: true };
  }
  return { notFound: true };
}
