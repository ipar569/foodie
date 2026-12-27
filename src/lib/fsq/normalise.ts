/**
 * Turn rows of Foursquare OS Places (open data, Apache 2.0) into places we can add, or a reason
 * to skip them. Pure functions, no I/O.
 *
 * Column names follow the OS Places schema (docs.foursquare.com, "Places OS data schema").
 * Category labels are breadcrumbs such as "Dining and Drinking > Restaurant > Japanese Restaurant".
 * The second-level names below were written from Foursquare's taxonomy as we know it; the import
 * report lists every second-level name it skipped or didn't recognise, so check that list on the
 * first import of each city.
 */
import {
  foodCategories,
  shortIdFor,
  slugify,
  type CategoryRef,
  type DishRef,
  type VenueType,
} from "@/lib/osm/normalise";

/** One row of the export (`npm run fsq:import -- <city> --sql` prints the query that makes it). */
export interface FsqRow {
  fsq_place_id: string;
  name: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  address?: string | null;
  locality?: string | null;
  country?: string | null;
  date_refreshed?: string | null;
  date_closed?: string | null;
  tel?: string | null;
  website?: string | null;
  fsq_category_labels?: string[] | null;
  unresolved_flags?: string[] | null;
}

export interface FsqPlace {
  fsqId: string;
  shortId: string;
  slug: string;
  name: string;
  lon: number;
  lat: number;
  address: string | null;
  phone: string | null;
  website: string | null;
  categories: CategoryRef[];
  dishes: DishRef[];
}

export type SkipReason = "no_name_or_location" | "closed" | "flagged" | "stale" | "outside_area" | "not_food";

export type FsqResult = { place: FsqPlace } | { skip: SkipReason; level2?: string };

/** Foursquare's own guidance for "open and recently active" places: refreshed within a year. */
export const MAX_AGE_DAYS = 365;

/** Flags that mean someone reported the place gone, fake or private. Foursquare hasn't confirmed them. */
const SKIP_FLAGS = new Set([
  "closed",
  "doesnt_exist",
  "delete",
  "duplicate",
  "privatevenue",
  "inappropriate",
]);

const ROOT = "Dining and Drinking";

/** Second-level "Dining and Drinking" categories that are about drinks, not food. */
const DRINKS_ONLY = new Set([
  "Bar",
  "Brewery",
  "Cidery",
  "Distillery",
  "Meadery",
  "Vineyard",
  "Winery",
  "Night Club",
]);

/** Venue type for a second-level category; anything else under Dining and Drinking is a restaurant. */
const LEVEL2_VENUE: Record<string, VenueType> = {
  Restaurant: "restaurant",
  "Cafe, Coffee, and Tea House": "cafe",
  "Breakfast Spot": "cafe",
  "Juice Bar": "cafe",
  "Smoothie Shop": "cafe",
  "Dessert Shop": "cafe",
  Bakery: "bakery",
  "Donut Shop": "bakery",
  "Bagel Shop": "bakery",
  "Food Court": "food_court",
  "Food Truck": "fast_food",
  "Food Stand": "fast_food",
  "Snack Place": "fast_food",
};

/** Leaf names that say more about the venue than their second level does. */
const LEAF_VENUE: Record<string, VenueType> = {
  "Fast Food Restaurant": "fast_food",
  "Ice Cream Parlor": "ice_cream",
  "Gelato Shop": "ice_cream",
  "Frozen Yogurt Shop": "ice_cream",
};

/** Leaf names whose cuisine value can't be read off the name. */
const LEAF_VALUE: Record<string, string> = {
  Pizzeria: "pizza",
  "Pizza Place": "pizza",
  Steakhouse: "steak_house",
  "Coffee Shop": "coffee",
  "Tea Room": "tea",
  "Ice Cream Parlor": "ice_cream",
  "Gelato Shop": "gelato",
  "Frozen Yogurt Shop": "frozen_yogurt",
};

const SUFFIX = /\s+(restaurant|place|joint|shop|parlou?r|house|spot|stand|truck)$/i;

/**
 * The OSM-style cuisine value a leaf category stands for ("Japanese Restaurant" -> "japanese",
 * "Fish and Chips Shop" -> "fish_and_chips"). Values we have no mapping for are dropped later.
 */
export function leafValue(leaf: string): string {
  if (LEAF_VALUE[leaf]) return LEAF_VALUE[leaf];
  return leaf
    .replace(SUFFIX, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const num = (v: number | string | null | undefined) => (v == null || v === "" ? NaN : Number(v));
const text = (v: string | null | undefined) => v?.trim() || null;

function daysBetween(isoDate: string, today: Date): number {
  return (today.getTime() - new Date(isoDate.slice(0, 10) + "T00:00:00Z").getTime()) / 86_400_000;
}

/** `[minLon, minLat, maxLon, maxLat]` */
export type Bbox = [number, number, number, number];

export function normaliseFsq(
  row: FsqRow,
  {
    country,
    bbox,
    today = new Date(),
    maxAgeDays = MAX_AGE_DAYS,
  }: { country: string; bbox: Bbox; today?: Date; maxAgeDays?: number },
): FsqResult {
  const name = text(row.name);
  const lat = num(row.latitude);
  const lon = num(row.longitude);
  if (!row.fsq_place_id || !name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { skip: "no_name_or_location" };
  }
  if (
    (row.country && row.country.toLowerCase() !== country) ||
    lon < bbox[0] ||
    lat < bbox[1] ||
    lon > bbox[2] ||
    lat > bbox[3]
  ) {
    return { skip: "outside_area" };
  }
  if (row.date_closed) return { skip: "closed" };
  if ((row.unresolved_flags ?? []).some((f) => SKIP_FLAGS.has(f))) return { skip: "flagged" };
  if (!row.date_refreshed || daysBetween(row.date_refreshed, today) > maxAgeDays) return { skip: "stale" };

  // The first food label decides the venue type; every food label can add cuisines and dishes.
  const food = (row.fsq_category_labels ?? [])
    .map((label) => label.split(">").map((s) => s.trim()))
    .filter((parts) => parts[0] === ROOT && parts.length >= 2 && !DRINKS_ONLY.has(parts[1]));
  if (!food.length) {
    const level2 = (row.fsq_category_labels ?? []).map((l) => l.split(">")[1]?.trim()).find(Boolean);
    return { skip: "not_food", level2 };
  }
  const [first] = food;
  const firstLeaf = first[first.length - 1];
  const venue = LEAF_VENUE[firstLeaf] ?? LEVEL2_VENUE[first[1]] ?? "restaurant";
  const values = food.filter((parts) => parts.length >= 3).map((parts) => leafValue(parts[parts.length - 1]));
  const { categories, dishes } = foodCategories(venue, values, { onlyKnown: true });

  const address = [text(row.address), text(row.locality)].filter(Boolean).join(", ") || null;
  return {
    place: {
      fsqId: row.fsq_place_id,
      shortId: shortIdFor(`fsq:${row.fsq_place_id}`),
      slug: slugify(name) || "place",
      name,
      lon,
      lat,
      address,
      phone: text(row.tel),
      website: text(row.website),
      categories: [...categories.values()],
      dishes: [...dishes.values()],
    },
  };
}

/** Second-level names that fell through to "restaurant" without a mapping, to review on first import. */
export function unmappedLevel2(row: FsqRow): string | null {
  for (const label of row.fsq_category_labels ?? []) {
    const parts = label.split(">").map((s) => s.trim());
    if (parts[0] === ROOT && parts[1] && !DRINKS_ONLY.has(parts[1]) && !(parts[1] in LEVEL2_VENUE))
      return parts[1];
  }
  return null;
}
