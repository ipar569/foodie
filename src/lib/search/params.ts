/**
 * Reading the suggestions route's query string: which live city, and what was typed.
 * No database access here, so it is unit tested and shared by the route handler.
 */
import { getCity, getCountry } from "@/config/regions";
import type { CityRef } from "@/lib/links";
import { cleanQuery } from "./query";

export type SuggestParams =
  | { ok: true; q: string; city: CityRef }
  | { ok: false; status: 400 | 404; error: string };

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
