/**
 * A synthetic city about the size of seeded Auckland (5,700 places, 360 suburbs), for
 * performance tests. Deterministic: the same names every run. Everything sits in its own
 * city with its own dish and cuisine slugs (prefixed "bulk-"), so fixture tests, which are
 * all scoped to Auckland or Wellington, see none of it.
 */
import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "@/db/schema";

type Db = PostgresJsDatabase<typeof s>;

export const BULK_CITY = { country: "nz", city: "bulkton" };

const PREFIXES = [
  "Golden", "Little", "Old", "Blue", "Red", "Green", "Happy", "Lucky", "Sunny", "Royal", "Urban", "Corner",
  "Harbour", "Village", "Night", "Morning", "Spice", "Silver", "Paper", "Salt", "Kōwhai", "Tōtara", "Mānuka",
  "Big", "Wild", "Hidden", "Twin", "Hungry", "Smoky", "Fresh",
];
const CORES = [
  "Dragon", "Lotus", "Bamboo", "Olive", "Fig", "Tiger", "Panda", "Kiwi", "Tūī", "Pōhutukawa", "Ramen", "Pho",
  "Taco", "Curry", "Sushi", "Burger", "Pizza", "Noodle", "Dumpling", "Bao", "Laksa", "Kebab", "Espresso",
  "Bagel", "Brunch", "Donut", "Falafel", "Gelato", "Satay", "Wok",
];
const SUFFIXES = [
  "Kitchen", "Cafe", "Eatery", "Bar", "House", "Bistro", "Diner", "Canteen", "Express", "Garden", "Room", "Co",
  "Grill", "Takeaways", "Restaurant",
];
const AREA_FIRST = [
  "North", "South", "East", "West", "Upper", "Lower", "Mt", "Point", "Glen", "Port", "New", "Old", "St", "Te",
  "Grey", "Green", "Red", "Royal",
];
const AREA_SECOND = [
  "Albert", "Eden", "Wellesley", "Roskill", "Chevalier", "Herne", "Lynn", "Kohimarama", "Māngere", "Ōrākei",
  "Ōtāhuhu", "Papatoetoe", "Onehunga", "Avondale", "Henderson", "Takapuna", "Devonport", "Remuera", "Epsom", "Parnell",
];
const DISHES = [
  "Ramen", "Pho", "Laksa", "Dumplings", "Bao", "Sushi", "Pizza", "Burger", "Fish and chips", "Tacos", "Burrito",
  "Pad thai", "Green curry", "Butter chicken", "Biryani", "Dosa", "Kebab", "Falafel", "Shawarma", "Gelato",
  "Croissant", "Eggs benedict", "Flat white", "Pavlova", "Mince pie", "Hāngī", "Kimchi", "Bibimbap",
  "Fried chicken", "Banh mi", "Dim sum", "Hot pot", "Udon", "Tempura", "Paella", "Lasagne", "Carbonara",
  "Souvlaki", "Poke", "Nachos", "Bagel", "Donut", "Steak", "Oysters", "Mussels", "Whitebait fritter",
  "Roti", "Satay", "Nasi goreng", "Peking duck",
];
const CUISINES = [
  "Japanese", "Chinese", "Thai", "Vietnamese", "Korean", "Indian", "Italian", "French", "Mexican", "Greek",
  "Turkish", "Lebanese", "Malaysian", "Indonesian", "Spanish", "American", "Māori", "Pacific", "Kiwi", "Nepalese",
  "Sri Lankan", "Filipino", "Taiwanese", "Middle Eastern", "Ethiopian", "Brazilian", "Peruvian", "German",
  "Cambodian", "Burmese",
];

/** Small seeded PRNG (mulberry32), so the data is the same every run. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slugify = (v: string) =>
  v
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function insertChunked<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>, size = 1000) {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}

export async function seedBulkCity(db: Db, { places: placeCount = 5700, areas: areaCount = 360 } = {}) {
  const rnd = random(42);
  const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

  const [city] = await db
    .insert(s.cities)
    .values({ countryCode: BULK_CITY.country, slug: BULK_CITY.city, name: "Bulkton", centre: { x: 175, y: -37 } })
    .returning();

  const areaNames = AREA_FIRST.flatMap((a) => AREA_SECOND.map((b) => `${a} ${b}`)).slice(0, areaCount);
  const areas = await db
    .insert(s.areas)
    .values(areaNames.map((name) => ({ cityId: city.id, slug: slugify(name), name })))
    .returning({ id: s.areas.id });

  const cuisines = await db
    .insert(s.categories)
    .values(CUISINES.map((name) => ({ slug: `bulk-${slugify(name)}`, name, kind: "cuisine" as const })))
    .returning({ id: s.categories.id });
  const dishes = await db
    .insert(s.dishes)
    .values(DISHES.map((name) => ({ slug: `bulk-${slugify(name)}`, name })))
    .returning({ id: s.dishes.id });

  const placeRows = Array.from({ length: placeCount }, (_, i) => {
    const name = `${pick(PREFIXES)} ${pick(CORES)} ${pick(SUFFIXES)}`;
    return {
      shortId: `bulk${i}`,
      slug: slugify(name),
      name,
      countryCode: BULK_CITY.country,
      cityId: city.id,
      areaId: pick(areas).id,
      location: { x: 175 + rnd() / 10, y: -37 + rnd() / 10 },
      status: rnd() < 0.05 ? ("closed" as const) : ("open" as const),
    };
  });
  const places: { id: string }[] = [];
  await insertChunked(placeRows, async (chunk) =>
    places.push(...(await db.insert(s.places).values(chunk).returning({ id: s.places.id }))),
  );

  const placeCategories = places.map((p) => ({ placeId: p.id, categoryId: pick(cuisines).id }));
  const placeDishes = places.flatMap((p) => {
    const ids = new Set(Array.from({ length: Math.floor(rnd() * 4) }, () => pick(dishes).id));
    return [...ids].map((dishId) => ({ placeId: p.id, dishId }));
  });
  const scores = places
    .filter(() => rnd() < 0.3)
    .map((p) => ({ placeId: p.id, score: 2 + rnd() * 3, weightTotal: 5, reviewCount: 5 }));

  await insertChunked(placeCategories, (c) => db.insert(s.placeCategories).values(c));
  await insertChunked(placeDishes, (c) => db.insert(s.placeDishes).values(c));
  await insertChunked(scores, (c) => db.insert(s.placeScores).values(c));

  // Fresh statistics, as a real seed would have after autovacuum, so plans match production.
  await db.execute(sql`analyze place, area, category, dish, place_category, place_dish, place_score`);
}
