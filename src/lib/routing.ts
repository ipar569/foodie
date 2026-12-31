/**
 * Decisions src/proxy.ts makes before a page renders, kept here as a plain function so it can be
 * unit tested. Only static config is used: the proxy must stay fast and never touch the database.
 */
import { getCity, getCountry } from "@/config/regions";
import { pageParam } from "@/lib/browse";
import { homeCity } from "@/lib/home";
import { cuisineHref, dishHref } from "@/lib/links";
import { listsForCity } from "@/lib/editorial";
import { EDITORIAL_LISTS } from "@/lib/editorial/lists";
import { cleanSlug } from "@/lib/slug";

/**
 * Internal routes the proxy rewrites to, so pages that used to read the query string can be
 * prerendered whole (a full-page cache hit costs a few ms of Worker CPU; resuming a partly
 * prerendered page costs 15-30 ms, see docs/adr/0003-hosting.md). They render when visited
 * directly too (OpenNext runs the proxy again on the rewritten path), with the public URL as
 * canonical; nothing links to them.
 * - `/?country=nz&city=wellington` renders `/home/nz/wellington`.
 * - `/nz/auckland?page=2` renders `/nz/auckland/page/2`, prerendered whole.
 * - `/nz/auckland?page=3` and later render `/nz/auckland/page/later?page=3`. Its shell is
 *   prerendered per city and it reads the page number at request time. A shell for the
 *   `/page/[page]` route itself would be empty, because the page number is a route param, and an
 *   empty shell stays blank on Workers (see docs/adr/0003-hosting.md).
 */
export const HOME_SEGMENT = "home";
export const PAGE_SEGMENT = "page";
export const LATER_PAGES_SEGMENT = "later";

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
  HOME_SEGMENT,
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

/** `/home/<country>/<city>` is a live city's home, as the proxy rewrites it (lower case). */
function homeRoute(country: string, city: string): boolean {
  const c = homeCity({ country, city });
  return c.country === country && c.city === city;
}

export type RouteDecision = { redirect: string } | { rewrite: string } | { notFound: true } | null;

/**
 * - Old filter URLs (`/nz/auckland?cuisine=japanese`, `?dish=ramen`) move to their own pages.
 * - An unknown country, or a city that isn't live, is a real 404. Rendered pages can only send a
 *   "not found" page with status 200 once streaming has started (Cache Components).
 * - The home page with a city, and city pages after the first, render internal routes (see
 *   HOME_SEGMENT).
 * - Anything else: null, render as usual.
 */
export function routeDecision(pathname: string, search: URLSearchParams): RouteDecision {
  const segs = pathname.split("/").filter(Boolean);
  if (segs.length === 0) {
    if (!search.has("city")) return null;
    const c = homeCity({ country: search.get("country") ?? undefined, city: search.get("city") ?? undefined });
    return { rewrite: `/${HOME_SEGMENT}/${c.country}/${c.city}` };
  }
  if (segs[0] === HOME_SEGMENT) return segs.length === 3 && homeRoute(segs[1], segs[2]) ? null : { notFound: true };
  if (RESERVED_TOP_LEVEL.has(segs[0])) return null;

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
    if (!to) {
      const n = pageParam(search.get("page") ?? undefined);
      if (n === 2) return { rewrite: `/${ref.country}/${ref.city}/${PAGE_SEGMENT}/2` };
      return n > 2 ? { rewrite: `/${ref.country}/${ref.city}/${PAGE_SEGMENT}/${LATER_PAGES_SEGMENT}?page=${n}` } : null;
    }
    const page = search.get("page");
    return { redirect: page && /^[1-9]\d{0,5}$/.test(page) && page !== "1" ? `${to}?page=${page}` : to };
  }
  // /<country>/<city>/<suburb>, /<country>/<city>/new, /<country>/<city>/lists
  if (segs.length === 3) return FILTER_SEGMENTS.has(segs[2]) ? { notFound: true } : null;
  // /<country>/<city>/page/2 and /<country>/<city>/page/later?page=<n>: where `?page=2` and
  // `?page=<n>` (n >= 3) render from.
  if (segs.length === 4 && segs[2] === PAGE_SEGMENT) {
    if (segs[3] === "2") return null;
    if (segs[3] === LATER_PAGES_SEGMENT && pageParam(search.get("page") ?? undefined) > 2) return null;
    return { notFound: true };
  }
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
