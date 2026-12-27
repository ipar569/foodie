/**
 * The home page's logic, kept apart from React so it can be unit tested: which city it shows,
 * the city nearest the visitor ("Near me"), and the city's widgets from src/config/home.ts.
 */
import { COUNTRIES, defaultCity, getCity, getCountry } from "@/config/regions";
import { DEFAULT_HOME_WIDGETS, HOME_WIDGETS, WIDGET_IDS, type WidgetId } from "@/config/home";
import { distanceMetres } from "@/lib/geo";
import type { CityRef } from "@/lib/links";
import { OSM_REGIONS } from "@/lib/osm/regions";

/** "Near me" picks a live city only within this distance of its centre. */
export const NEAR_ME_MAX_KM = 100;

export interface HomeCity extends CityRef {
  name: string;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The city from `/?country=nz&city=wellington`; the default city when missing, unknown or not live. */
export function homeCity(sp: Record<string, string | string[] | undefined>): HomeCity {
  const country = first(sp.country);
  const city = first(sp.city);
  const c = country ? getCountry(country) : undefined;
  const ci = c && city ? getCity(c.code, city) : undefined;
  if (c && ci?.live) return { country: c.code, city: ci.slug, name: ci.name };
  const d = defaultCity();
  return { country: d.country.code, city: d.city.slug, name: d.city.name };
}

/** Every live city, with its country. */
export function liveCities(): HomeCity[] {
  return COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug, name: x.name })),
  );
}

/** The live city whose centre is nearest, within NEAR_ME_MAX_KM; null when none is. */
export function nearestCity(at: { lat: number; lon: number }, maxKm = NEAR_ME_MAX_KM): HomeCity | null {
  if (!Number.isFinite(at.lat) || !Number.isFinite(at.lon)) return null;
  let best: { city: HomeCity; d: number } | null = null;
  for (const city of liveCities()) {
    const region = OSM_REGIONS[city.city];
    if (!region || region.country !== city.country) continue;
    const d = distanceMetres(at, region.centre);
    if (d <= maxKm * 1000 && (!best || d < best.d)) best = { city, d };
  }
  return best?.city ?? null;
}

/** The home page URL for a city. */
export const homeHref = (c: CityRef) => `/?${new URLSearchParams({ country: c.country, city: c.city })}`;

/** The city's widgets in order: unknown ids and repeats dropped. */
export function homeWidgets(
  c: CityRef,
  config: Record<string, readonly string[]> = HOME_WIDGETS,
  fallback: readonly string[] = DEFAULT_HOME_WIDGETS,
): WidgetId[] {
  const ids = config[`${c.country}/${c.city}`] ?? fallback;
  const known = new Set<string>(WIDGET_IDS);
  return [...new Set(ids)].filter((id): id is WidgetId => known.has(id));
}

/** "Best of a dish" rotates among this many of the city's most common dishes. */
export const ROTATING_DISHES = 6;

/**
 * The item for a local date (`YYYY-MM-DD`): a different one each day, in turn, the same for
 * everyone that day. Null for an empty list or a bad date.
 */
export function rotatingPick<T>(items: readonly T[], date: string): T | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!items.length || !m) return null;
  const day = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000;
  if (!Number.isInteger(day)) return null;
  return items[((day % items.length) + items.length) % items.length];
}
