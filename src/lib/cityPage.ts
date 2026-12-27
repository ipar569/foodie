/** Shared by a city's own pages (new openings, lists): the live city a route's params name. */
import { COUNTRIES, getCity, getCountry, type CityConfig, type CountryConfig } from "@/config/regions";
import type { CityRef } from "@/lib/links";

export type LiveCity = { c: CountryConfig; ci: CityConfig; ref: CityRef };

/** The country and live city, or null when either is unknown or the city isn't live. */
export function liveCity(country: string, city: string): LiveCity | null {
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci?.live) return null;
  return { c, ci, ref: { country: c.code, city: ci.slug } };
}

/** Every live city, as route params. */
export const liveCityParams = () =>
  COUNTRIES.flatMap((c) => c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })));

/** `2026-12-03` → "3 Dec 2026" in the country's locale; the date is a calendar day, so no time zone. */
export function formatDay(date: string, locale: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
