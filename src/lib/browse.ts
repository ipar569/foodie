/**
 * Words and URLs for the browse pages: a city, a suburb, a cuisine or a dish in a city.
 * Each page gets its own heading, title and description (M1-11).
 */
import { cityHref, cuisineHref, dishHref, suburbHref, type CityRef } from "@/lib/links";

export type BrowseTarget =
  { kind: "city" } | { kind: "suburb" | "cuisine" | "dish"; slug: string; name: string };

export function browsePath(c: CityRef, t: BrowseTarget, page = 1): string {
  const base =
    t.kind === "city"
      ? cityHref(c)
      : t.kind === "suburb"
        ? suburbHref(c, t.slug)
        : t.kind === "cuisine"
          ? cuisineHref(c, t.slug)
          : dishHref(c, t.slug);
  return page > 1 ? `${base}?page=${page}` : base;
}

export function browseHeading(cityName: string, t: BrowseTarget): string {
  switch (t.kind) {
    case "city":
      return `Best food in ${cityName}`;
    case "suburb":
      return `Best food in ${t.name}, ${cityName}`;
    case "cuisine":
      return `Best ${t.name} food in ${cityName}`;
    case "dish":
      return `Best ${t.name} in ${cityName}`;
  }
}

const TITLE_TAIL = {
  city: "top places & dishes",
  suburb: "top places to eat",
  cuisine: "top places, ranked",
  dish: "where to eat it",
} as const;

export function browseTitle(cityName: string, t: BrowseTarget, page = 1): string {
  return `${browseHeading(cityName, t)}: ${TITLE_TAIL[t.kind]}${page > 1 ? ` (page ${page})` : ""} | Foodie`;
}

export function browseDescription(cityName: string, t: BrowseTarget, total: number, locale = "en"): string {
  const n = total.toLocaleString(locale);
  const places = total === 1 ? "place" : "places";
  switch (t.kind) {
    case "city":
      return `The best places to eat in ${cityName}, ranked: ${n} ${places} with cuisines, dishes, opening hours and maps.`;
    case "suburb":
      return `Where to eat in ${t.name}, ${cityName}: ${n} ${places}, ranked, with opening hours and maps.`;
    case "cuisine":
      return `The best ${t.name} food in ${cityName}: ${n} ${places}, ranked, with opening hours and maps.`;
    case "dish":
      return `Where to get ${t.name} in ${cityName}: ${n} ${places}, ranked, with opening hours and maps.`;
  }
}

/** Read `?page=` from the URL: a whole number from 1, else 1. */
export function pageParam(v: unknown): number {
  const n = typeof v === "string" && /^\d{1,6}$/.test(v) ? Number(v) : 1;
  return Math.max(1, n);
}
