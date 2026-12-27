/**
 * Reading query strings for search: the suggestions route's and the /search page's.
 * No database access here, so it is unit tested and shared by the route handler and the page.
 */
import { defaultCity, getCity, getCountry } from "@/config/regions";
import type { CityRef } from "@/lib/links";
import { cleanSlug } from "@/lib/slug";
import { cleanQuery, MAX_SEARCH_PAGE } from "./query";

export type SuggestParams =
  { ok: true; q: string; city: CityRef } | { ok: false; status: 400 | 404; error: string };

/** `?country=nz&city=auckland&q=ram`. The city must be live; the text is cleaned. */
export function parseSuggestParams(params: URLSearchParams): SuggestParams {
  const country = params.get("country");
  const city = params.get("city");
  if (!country || !city) return { ok: false, status: 400, error: "country and city are required" };

  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci?.live) return { ok: false, status: 404, error: "unknown city" };

  return { ok: true, q: cleanQuery(params.get("q") ?? ""), city: { country: c.code, city: ci.slug } };
}

/** A page's query string as Next passes it: repeated keys come as arrays. */
export type PageSearchParams = Record<string, string | string[] | undefined>;

/** What the /search page shows: the text, the city and the filters, all checked. */
export interface SearchPageState {
  q: string;
  city: CityRef;
  cuisine?: string;
  dish?: string;
  suburb?: string;
  openNow: boolean;
  page: number;
}

export type SearchPageParams = { ok: true; state: SearchPageState } | { ok: false };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * `/search?q=ramen&country=nz&city=auckland&suburb=ponsonby&open=1&page=2`. With no country and
 * city, the default city; a city that is unknown or not live is not ok (the page is a 404).
 * Filters that aren't slug-shaped are dropped; a bad page number is page 1.
 */
export function parseSearchPageParams(sp: PageSearchParams): SearchPageParams {
  const country = first(sp.country);
  const city = first(sp.city);
  let ref: CityRef;
  if (!country && !city) {
    const d = defaultCity();
    ref = { country: d.country.code, city: d.city.slug };
  } else {
    const c = country ? getCountry(country) : undefined;
    const ci = c && city ? getCity(c.code, city) : undefined;
    if (!c || !ci?.live) return { ok: false };
    ref = { country: c.code, city: ci.slug };
  }
  const page = Number(first(sp.page));
  return {
    ok: true,
    state: {
      q: cleanQuery(first(sp.q) ?? ""),
      city: ref,
      cuisine: cleanSlug(first(sp.cuisine)),
      dish: cleanSlug(first(sp.dish)),
      suburb: cleanSlug(first(sp.suburb)),
      openNow: first(sp.open) === "1",
      page: Number.isInteger(page) && page >= 1 && page <= MAX_SEARCH_PAGE ? page : 1,
    },
  };
}
