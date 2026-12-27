/**
 * Turn raw Overpass elements into Foodie places, categories, dishes and suburbs.
 * Pure functions (no I/O) so they're easy to test.
 */
import { createHash } from "node:crypto";

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export type CategoryKind = "cuisine" | "venue_type" | "feature";

export interface CategoryRef {
  slug: string;
  name: string;
  kind: CategoryKind;
}

export interface DishRef {
  slug: string;
  name: string;
}

export interface NormalisedPlace {
  osmId: string; // "node/123"
  shortId: string;
  slug: string;
  name: string;
  lon: number;
  lat: number;
  address: string | null;
  suburbName: string | null; // from addr:suburb, if present
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  openedOn: string | null; // YYYY-MM-DD
  categories: CategoryRef[];
  dishes: DishRef[];
}

export interface NormalisedSuburb {
  slug: string;
  name: string;
  lon: number;
  lat: number;
  rank: number; // suburb > quarter > town > village when slugs clash
}

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip macrons/accents: "Ōtāhuhu" -> "Otahuhu"
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Stable 8-char id derived from the source id, so re-seeding keeps URLs stable. */
export function shortIdFor(sourceKey: string): string {
  const n = BigInt("0x" + createHash("sha256").update(sourceKey).digest("hex").slice(0, 16));
  return n.toString(36).padStart(8, "0").slice(-8);
}

const titleCase = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/* ---------------------------- Category maps ---------------------------- */

const VENUE_TYPES = {
  restaurant: "Restaurant",
  cafe: "Cafe",
  fast_food: "Takeaway",
  food_court: "Food court",
  ice_cream: "Ice cream & gelato",
  bakery: "Bakery",
} as const;

/** OSM cuisine values that are cuisines (nationality/style). Others may be dishes. */
const CUISINES: Record<string, string> = {
  american: "American",
  asian: "Asian",
  brazilian: "Brazilian",
  british: "British",
  burmese: "Burmese",
  cambodian: "Cambodian",
  chinese: "Chinese",
  filipino: "Filipino",
  french: "French",
  fusion: "Fusion",
  georgian: "Georgian",
  german: "German",
  greek: "Greek",
  indian: "Indian",
  indonesian: "Indonesian",
  international: "International",
  italian: "Italian",
  japanese: "Japanese",
  korean: "Korean",
  lebanese: "Lebanese",
  malaysian: "Malaysian",
  mediterranean: "Mediterranean",
  mexican: "Mexican",
  middle_eastern: "Middle Eastern",
  nepalese: "Nepalese",
  peruvian: "Peruvian",
  pacific: "Pacific",
  polynesian: "Pacific",
  samoan: "Pacific",
  tongan: "Pacific",
  maori: "Māori",
  regional: "Kiwi",
  new_zealand: "Kiwi",
  kiwi: "Kiwi",
  portuguese: "Portuguese",
  russian: "Russian",
  spanish: "Spanish",
  sri_lankan: "Sri Lankan",
  taiwanese: "Taiwanese",
  thai: "Thai",
  turkish: "Turkish",
  vietnamese: "Vietnamese",
  vegan: "Vegan",
  vegetarian: "Vegetarian",
  seafood: "Seafood",
  steak_house: "Steakhouse",
  barbecue: "BBQ",
  bbq: "BBQ",
  brunch: "Brunch",
  breakfast: "Brunch",
  dessert: "Dessert",
  oriental: "Asian",
  arab: "Middle Eastern",
  local: "Kiwi",
  european: "European",
  fish: "Seafood",
};

/** Cuisine values that add nothing beyond the venue type. */
const IGNORED = new Set(["cafe", "restaurant", "fast_food", "takeaway", "regional_cuisine"]);

/** OSM cuisine values that are really dishes. value -> canonical dish name. */
const DISHES: Record<string, string> = {
  pizza: "Pizza",
  burger: "Burger",
  sushi: "Sushi",
  ramen: "Ramen",
  noodle: "Noodles",
  noodles: "Noodles",
  dumpling: "Dumplings",
  dumplings: "Dumplings",
  kebab: "Kebab",
  fish_and_chips: "Fish and chips",
  fried_chicken: "Fried chicken",
  chicken: "Chicken",
  sandwich: "Sandwiches",
  bagel: "Bagels",
  donut: "Donuts",
  doughnut: "Donuts",
  crepe: "Crêpes",
  pie: "Pies",
  hot_dog: "Hot dogs",
  curry: "Curry",
  laksa: "Laksa",
  pho: "Pho",
  banh_mi: "Bánh mì",
  dim_sum: "Dim sum",
  hot_pot: "Hot pot",
  hotpot: "Hot pot",
  tacos: "Tacos",
  taco: "Tacos",
  burrito: "Burritos",
  poke: "Poke",
  bubble_tea: "Bubble tea",
  coffee_shop: "Coffee",
  coffee: "Coffee",
  tea: "Tea",
  juice: "Juice & smoothies",
  smoothie: "Juice & smoothies",
  ice_cream: "Ice cream",
  gelato: "Ice cream",
  frozen_yogurt: "Frozen yoghurt",
  cake: "Cakes",
  waffle: "Waffles",
  pancake: "Pancakes",
  bakery: "Baked goods",
  souvlaki: "Souvlaki",
  falafel: "Falafel",
  shawarma: "Shawarma",
  korean_bbq: "Korean BBQ",
  udon: "Udon",
  katsu: "Katsu",
  yakitori: "Yakitori",
  bao: "Bao",
  italian_pizza: "Pizza",
  pasta: "Pasta",
  pita: "Pita wraps",
  roast: "Roast",
  tapas: "Tapas",
};

/** Cuisine implied by a dish, so "ramen" places also show up under Japanese. */
const DISH_IMPLIES_CUISINE: Record<string, string> = {
  sushi: "japanese",
  ramen: "japanese",
  udon: "japanese",
  katsu: "japanese",
  yakitori: "japanese",
  pho: "vietnamese",
  banh_mi: "vietnamese",
  laksa: "malaysian",
  dim_sum: "chinese",
  dumpling: "chinese",
  dumplings: "chinese",
  hot_pot: "chinese",
  hotpot: "chinese",
  korean_bbq: "korean",
  tacos: "mexican",
  taco: "mexican",
  burrito: "mexican",
  souvlaki: "greek",
  kebab: "middle_eastern",
  falafel: "middle_eastern",
  shawarma: "middle_eastern",
  italian_pizza: "italian",
  pasta: "italian",
  tapas: "spanish",
};

function cuisineRef(value: string): CategoryRef {
  const name = CUISINES[value] ?? titleCase(value);
  return { slug: slugify(name), name, kind: "cuisine" };
}

export type VenueType = keyof typeof VENUE_TYPES;

/**
 * Categories and dishes for a venue type and its cuisine values (OSM `cuisine` values such as
 * "japanese" or "pizza"). Shared with the Foursquare import, which passes `onlyKnown` so labels
 * we have no mapping for are dropped instead of becoming new cuisines.
 */
export function foodCategories(
  venue: VenueType,
  values: string[],
  { onlyKnown = false }: { onlyKnown?: boolean } = {},
): { categories: Map<string, CategoryRef>; dishes: Map<string, DishRef> } {
  const categories = new Map<string, CategoryRef>();
  const dishes = new Map<string, DishRef>();
  const addCat = (ref: CategoryRef) => categories.set(`${ref.kind}:${ref.slug}`, ref);

  addCat({ slug: slugify(VENUE_TYPES[venue]), name: VENUE_TYPES[venue], kind: "venue_type" });
  const all = venue === "ice_cream" ? [...values, "ice_cream"] : values;
  for (const v of all) {
    if (IGNORED.has(v)) continue;
    if (DISHES[v]) {
      const name = DISHES[v];
      dishes.set(slugify(name), { slug: slugify(name), name });
      if (DISH_IMPLIES_CUISINE[v]) addCat(cuisineRef(DISH_IMPLIES_CUISINE[v]));
    } else if (onlyKnown ? v in CUISINES : /^[a-z_]{3,30}$/.test(v)) {
      addCat(cuisineRef(v));
    }
  }
  return { categories, dishes };
}

/* ------------------------------ Normalise ------------------------------ */

function coords(el: OsmElement): { lon: number; lat: number } | null {
  if (el.lat != null && el.lon != null) return { lat: el.lat, lon: el.lon };
  if (el.center) return el.center;
  return null;
}

function parseStartDate(v: string | undefined): string | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return null;
  return `${m[1]}-${m[2] ?? "01"}-${m[3] ?? "01"}`;
}

function buildAddress(t: Record<string, string>): string | null {
  const street = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
  const parts = [
    t["addr:unit"] ? `${t["addr:unit"]}/${street}` : street,
    t["addr:suburb"],
    t["addr:city"],
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

export function isFoodPlace(t: Record<string, string> | undefined): boolean {
  if (!t?.name) return false;
  return t.amenity in VENUE_TYPES || t.shop === "bakery";
}

export function normalisePlace(el: OsmElement): NormalisedPlace | null {
  const t = el.tags;
  const c = coords(el);
  if (!t || !c || !isFoodPlace(t)) return null;

  const venue = t.shop === "bakery" ? "bakery" : (t.amenity as VenueType);
  const values = (t.cuisine ?? "")
    .split(/[;,]/)
    .map((v) => v.trim().toLowerCase().replace(/\s+/g, "_"))
    .filter(Boolean);
  const { categories, dishes } = foodCategories(venue, values);
  const addCat = (ref: CategoryRef) => categories.set(`${ref.kind}:${ref.slug}`, ref);

  const diet = (k: string) => t[`diet:${k}`] === "yes" || t[`diet:${k}`] === "only";
  if (diet("vegan")) addCat({ slug: "vegan-friendly", name: "Vegan-friendly", kind: "feature" });
  if (diet("vegetarian"))
    addCat({ slug: "vegetarian-friendly", name: "Vegetarian-friendly", kind: "feature" });
  if (diet("halal")) addCat({ slug: "halal", name: "Halal", kind: "feature" });
  if (diet("gluten_free"))
    addCat({ slug: "gluten-free-options", name: "Gluten-free options", kind: "feature" });

  const osmId = `${el.type}/${el.id}`;
  return {
    osmId,
    shortId: shortIdFor(`osm:${osmId}`),
    slug: slugify(t.name) || "place",
    name: t.name.trim(),
    lon: c.lon,
    lat: c.lat,
    address: buildAddress(t),
    suburbName: t["addr:suburb"]?.trim() || null,
    phone: t.phone ?? t["contact:phone"] ?? null,
    website: t.website ?? t["contact:website"] ?? null,
    openingHours: t.opening_hours ?? null,
    openedOn: parseStartDate(t.start_date),
    categories: [...categories.values()],
    dishes: [...dishes.values()],
  };
}

const PLACE_RANK: Record<string, number> = { suburb: 4, quarter: 3, town: 2, village: 1 };

/**
 * Words that city URLs use at a suburb's depth (`/nz/auckland/new`, see src/lib/routing.ts).
 * A suburb whose slug would be one gets "-suburb" added, so its page isn't hidden.
 */
export const RESERVED_SUBURB_SLUGS = new Set(["cuisine", "dish", "new", "lists"]);

const suburbSlug = (name: string) => {
  const slug = slugify(name);
  return RESERVED_SUBURB_SLUGS.has(slug) ? `${slug}-suburb` : slug;
};

export function normaliseSuburb(el: OsmElement): NormalisedSuburb | null {
  const t = el.tags;
  if (el.type !== "node" || !t?.name || !(t.place in PLACE_RANK) || el.lat == null || el.lon == null)
    return null;
  return {
    slug: suburbSlug(t.name),
    name: t.name.trim(),
    lon: el.lon,
    lat: el.lat,
    rank: PLACE_RANK[t.place],
  };
}

export function normaliseAll(elements: OsmElement[]) {
  const places = new Map<string, NormalisedPlace>();
  const suburbs = new Map<string, NormalisedSuburb>();
  for (const el of elements) {
    const p = normalisePlace(el);
    if (p) places.set(p.osmId, p);
    const s = normaliseSuburb(el);
    if (s && (suburbs.get(s.slug)?.rank ?? 0) < s.rank) suburbs.set(s.slug, s);
  }
  return { places: [...places.values()], suburbs: [...suburbs.values()] };
}
