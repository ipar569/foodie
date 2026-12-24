/**
 * URLs for the site's pages, in one place so routes can move without hunting for strings.
 * Some targets are planned but not built yet; each says which work item brings it.
 */

export interface CityRef {
  country: string;
  city: string;
}

const seg = encodeURIComponent;

export const cityHref = (c: CityRef) => `/${seg(c.country)}/${seg(c.city)}`;

/** The city list filtered to a dish. Moves to /<country>/<city>/dish/<slug> in M1-11. */
export const dishHref = (c: CityRef, slug: string) => `${cityHref(c)}?dish=${seg(slug)}`;

/** The city list filtered to a cuisine. Moves to /<country>/<city>/cuisine/<slug> in M1-11. */
export const cuisineHref = (c: CityRef, slug: string) => `${cityHref(c)}?cuisine=${seg(slug)}`;

/** Suburb page, built in M1-11. */
export const suburbHref = (c: CityRef, slug: string) => `${cityHref(c)}/${seg(slug)}`;

/** Place page, built in M1-10. */
export const placeHref = (p: { slug: string; shortId: string }) =>
  `/place/${seg(p.slug ? `${p.slug}-${p.shortId}` : p.shortId)}`;

/** Search results page, built in M1-06. */
export const searchHref = (c: CityRef, q: string) =>
  `/search?${new URLSearchParams({ q, country: c.country, city: c.city })}`;
