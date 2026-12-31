/**
 * Place page helpers: display text and schema.org structured data. Pure, unit tested;
 * the page is src/app/place/[slug]/page.tsx and its data comes from src/lib/queries/place.ts.
 */
import type { Week } from "@/lib/hours";

/** Price level 1–4 as "$" to "$$$$"; `null` when unknown or out of range. */
export function priceText(level: number | null): string | null {
  return level != null && Number.isInteger(level) && level >= 1 && level <= 4 ? "$".repeat(level) : null;
}

/** "350 m", "1.2 km". */
export function distanceText(metres: number): string {
  if (metres < 1000) return `${Math.max(0, Math.round(metres / 10) * 10)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}

/** A website as people read it: no scheme, no "www.", no trailing slash. */
export function websiteText(url: string): string {
  return url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

/** Only http(s) links are shown; OSM values can be anything. */
export function safeWebsite(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

const SCHEMA_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const hhmm = (minute: number) => {
  const m = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export interface OpeningHoursSpecification {
  "@type": "OpeningHoursSpecification";
  dayOfWeek: string;
  opens: string;
  closes: string;
}

/**
 * schema.org opening hours for a week. Spans past midnight close the next day ("closes" before
 * "opens", which schema.org allows); "open 24 hours" is 00:00–23:59, as Google documents it.
 * Spans with no closing time can't be described, so they are left out.
 */
export function openingHoursSpecification(week: Week): OpeningHoursSpecification[] {
  return week.flatMap((spans, day) =>
    spans
      .filter((s) => s.to !== null)
      .map((s) => ({
        "@type": "OpeningHoursSpecification" as const,
        dayOfWeek: `https://schema.org/${SCHEMA_DAYS[day]}`,
        opens: hhmm(s.from),
        closes: s.from === 0 && s.to === 1440 ? "23:59" : hhmm(s.to!),
      })),
  );
}

const SCHEMA_TYPES: Record<string, string> = {
  restaurant: "Restaurant",
  cafe: "CafeOrCoffeeShop",
  takeaway: "FastFoodRestaurant",
  bakery: "Bakery",
  "ice-cream-and-gelato": "IceCreamShop",
};

/** The most specific schema.org type for the place's venue types. */
export function schemaType(venueTypeSlugs: string[]): string {
  for (const slug of venueTypeSlugs) if (SCHEMA_TYPES[slug]) return SCHEMA_TYPES[slug];
  return "FoodEstablishment";
}

export interface JsonLdPlace {
  name: string;
  url: string;
  venueTypes: { slug: string }[];
  cuisines: { name: string }[];
  address: string | null;
  suburb: string | null;
  city: string | null;
  countryCode: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  priceLevel: number | null;
  week: Week | null;
}

/**
 * schema.org structured data for a place. Only facts we hold; no ratings until our own
 * reviews exist (M3), and never anyone else's.
 */
export function placeJsonLd(p: JsonLdPlace): Record<string, unknown> {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": schemaType(p.venueTypes.map((v) => v.slug)),
    name: p.name,
    url: p.url,
    geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
  };
  if (p.address) {
    data.address = {
      "@type": "PostalAddress",
      streetAddress: p.address,
      ...(p.suburb || p.city ? { addressLocality: p.suburb ?? p.city } : {}),
      ...(p.suburb && p.city ? { addressRegion: p.city } : {}),
      addressCountry: p.countryCode.toUpperCase(),
    };
  }
  if (p.cuisines.length) data.servesCuisine = p.cuisines.map((c) => c.name);
  if (p.phone) data.telephone = p.phone;
  const site = safeWebsite(p.website);
  if (site) data.sameAs = site;
  const price = priceText(p.priceLevel);
  if (price) data.priceRange = price;
  const hours = p.week ? openingHoursSpecification(p.week) : [];
  if (hours.length) data.openingHoursSpecification = hours;
  return data;
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so it can't close the tag. */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export interface MapsPlace {
  name: string;
  address: string | null;
  suburb: string | null;
  city: string | null;
  country: string | null;
  lat: number;
  lng: number;
}

/**
 * A Google Maps link that searches for the place by name and address, so Google shows the
 * place itself. Plain URL from our own data: no key and no API call (decision 5). A place we
 * can't locate in words gets its coordinates, which open as a bare pin.
 * https://developers.google.com/maps/documentation/urls/get-started#search-action
 */
export function googleMapsHref(p: MapsPlace): string {
  const where: string[] = [];
  for (const part of [...(p.address?.split(",") ?? []), p.suburb, p.city]) {
    const text = part?.trim();
    // Addresses often end in the suburb or city already.
    if (text && !where.some((seen) => seen.toLowerCase() === text.toLowerCase())) where.push(text);
  }
  const query = where.length ? [p.name, ...where, p.country].filter(Boolean).join(", ") : `${p.lat},${p.lng}`;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`;
}
