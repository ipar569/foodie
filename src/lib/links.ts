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

/** The city list filtered to a dish. Moves to /<country>/<city>/dish/<slug> in M1-11. */
export const dishHref = (c: CityRef, slug: string) => `${cityHref(c)}?dish=${seg(slug)}`;

/** The city list filtered to a cuisine. Moves to /<country>/<city>/cuisine/<slug> in M1-11. */
export const cuisineHref = (c: CityRef, slug: string) => `${cityHref(c)}?cuisine=${seg(slug)}`;

/** Suburb page, built in M1-11. */
export const suburbHref = (c: CityRef, slug: string) => `${cityHref(c)}/${seg(slug)}`;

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

/** Search results page, built in M1-06. */
export const searchHref = (c: CityRef, q: string) =>
  `/search?${new URLSearchParams({ q, country: c.country, city: c.city })}`;
