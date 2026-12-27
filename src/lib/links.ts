/**
 * URLs for the site's pages, in one place so routes can move without hunting for strings.
 * Some targets are planned but not built yet; each says which work item brings it.
 */

export interface CityRef {
  country: string;
  city: string;
}

const seg = encodeURIComponent;

/** The site's origin, from NEXT_PUBLIC_SITE_URL (see .env.example). */
export const siteUrl = () => new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");

/** A full URL for a path, for structured data and other places that need one. */
export const absoluteUrl = (path: string) => new URL(path, siteUrl()).href;

export const cityHref = (c: CityRef) => `/${seg(c.country)}/${seg(c.city)}`;

/** Best places for a dish in a city. */
export const dishHref = (c: CityRef, slug: string) => `${cityHref(c)}/dish/${seg(slug)}`;

/** Best places for a cuisine in a city. */
export const cuisineHref = (c: CityRef, slug: string) => `${cityHref(c)}/cuisine/${seg(slug)}`;

/** Best places in a suburb. */
export const suburbHref = (c: CityRef, slug: string) => `${cityHref(c)}/${seg(slug)}`;

/** A city's editorial lists, and one of them. */
export const listsHref = (c: CityRef) => `${cityHref(c)}/lists`;
export const listHref = (c: CityRef, slug: string) => `${listsHref(c)}/${seg(slug)}`;

/** New openings in a city. */
export const newOpeningsHref = (c: CityRef) => `${cityHref(c)}/new`;

/** Places near the visitor, wherever they are (the page asks the browser). */
export const NEAR_HREF = "/near";

/** Place page: `/place/<slug>-<shortid>`, or `/place/<shortid>` for a place without a slug. */
export const placeHref = (p: { slug: string; shortId: string }) =>
  `/place/${seg(p.slug ? `${p.slug}-${p.shortId}` : p.shortId)}`;

/**
 * Read a place page's URL segment. The short id follows the last hyphen (short ids have none);
 * the slug is only for people and search engines, so a wrong or old slug still finds the place.
 */
export function parsePlaceParam(param: string): { slug: string; shortId: string } | null {
  let value: string;
  try {
    value = decodeURIComponent(param).toLowerCase();
  } catch {
    return null;
  }
  const i = value.lastIndexOf("-");
  const shortId = value.slice(i + 1);
  if (!/^[0-9a-z]{1,16}$/.test(shortId)) return null;
  return { slug: i < 0 ? "" : value.slice(0, i), shortId };
}

/** Filters on the search page; unset ones are left out of the URL. */
export interface SearchLinkFilters {
  cuisine?: string;
  dish?: string;
  suburb?: string;
  openNow?: boolean;
  page?: number;
}

/** Search results page: `/search?q=ramen&country=nz&city=auckland`, then any filters. */
export function searchHref(c: CityRef, q: string, f: SearchLinkFilters = {}): string {
  const params = new URLSearchParams({ q, country: c.country, city: c.city });
  if (f.cuisine) params.set("cuisine", f.cuisine);
  if (f.dish) params.set("dish", f.dish);
  if (f.suburb) params.set("suburb", f.suburb);
  if (f.openNow) params.set("open", "1");
  if (f.page && f.page > 1) params.set("page", String(f.page));
  return `/search?${params}`;
}
