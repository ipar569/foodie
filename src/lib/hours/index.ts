import { getCountry } from "@/config/regions";
import { isPublicHoliday } from "./holidays";
import { parseOpeningHours, type Week } from "./parse";
import { hoursStatus, localTime, type HoursStatus } from "./status";

export { isPublicHoliday, nzPublicHolidays } from "./holidays";
export { parseOpeningHours, type ParsedHours, type Span, type Week } from "./parse";
export { hoursStatus, localTime, type HoursStatus, type LocalTime } from "./status";
export { formatDay, formatTime, PUBLIC_HOLIDAY_NOTE, statusText, weekLines, type HoursLine } from "./format";

/** What `place.hours` holds. */
export interface PlaceHours {
  source: "osm" | "owner";
  /** e.g. "ODbL-1.0" for OSM; `null` for owner-supplied. */
  licence: string | null;
  /** The value as given, shown when it can't be parsed. */
  raw: string;
  /** `null` when `raw` uses something the parser doesn't support. */
  week: Week | null;
  publicHolidays: boolean;
  exceptions: boolean;
}

export function toPlaceHours(raw: string, source: PlaceHours["source"], licence: string | null): PlaceHours {
  const parsed = parseOpeningHours(raw);
  return {
    source,
    licence,
    raw,
    week: parsed?.week ?? null,
    publicHolidays: parsed?.publicHolidays ?? false,
    exceptions: parsed?.exceptions ?? false,
  };
}

const isWeek = (w: unknown): w is Week => Array.isArray(w) && w.length === 7 && w.every(Array.isArray);

/** Read `place.hours`. Rows seeded before hours were parsed (`{source, raw}`) are parsed here. */
export function readPlaceHours(value: unknown): PlaceHours | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<PlaceHours>;
  if (typeof v.raw !== "string") return null;
  const source = v.source === "owner" ? "owner" : "osm";
  if (!("week" in v)) return toPlaceHours(v.raw, source, v.licence ?? (source === "osm" ? "ODbL-1.0" : null));
  return {
    source,
    licence: v.licence ?? null,
    raw: v.raw,
    week: isWeek(v.week) ? v.week : null,
    publicHolidays: v.publicHolidays === true,
    exceptions: v.exceptions === true,
  };
}

/**
 * Open now? In the city's time zone, with its public holidays. `null` when there are no
 * hours we can read (show `raw`, if any, instead).
 */
export function placeHoursStatus(
  hours: PlaceHours | null,
  now: Date,
  country: string,
  city: string,
): HoursStatus | null {
  const timeZone = getCountry(country)?.timezone;
  if (!hours?.week || !timeZone) return null;
  const at = localTime(now, timeZone);
  return hoursStatus(hours.week, at, isPublicHoliday(country, city, at.date));
}
