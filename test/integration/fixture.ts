/**
 * Small, hand-written fixture for integration tests: two cities, a handful of places
 * chosen to exercise filters, city scoping, status and ordering. Keep it small; add
 * rows only when a test needs them.
 */
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "@/db/schema";
import { toPlaceHours } from "@/lib/hours";

type Db = PostgresJsDatabase<typeof s>;

const point = (x: number, y: number) => ({ x, y });

export async function seedFixture(db: Db) {
  await db.insert(s.countries).values({
    code: "nz",
    name: "New Zealand",
    currency: "NZD",
    locale: "en-NZ",
    timezone: "Pacific/Auckland",
    isLive: true,
  });

  const [auckland, wellington] = await db
    .insert(s.cities)
    .values([
      { countryCode: "nz", slug: "auckland", name: "Auckland", centre: point(174.76, -36.85) },
      { countryCode: "nz", slug: "wellington", name: "Wellington", centre: point(174.78, -41.29) },
    ])
    .returning();

  const [ponsonby, mtEden] = await db
    .insert(s.areas)
    .values([
      { cityId: auckland.id, slug: "ponsonby", name: "Ponsonby" },
      { cityId: auckland.id, slug: "mt-eden", name: "Mt Eden" },
      // Macron in the name: search must match "Mangere" too.
      { cityId: auckland.id, slug: "mangere", name: "Māngere" },
    ])
    .returning();

  const [japanese, italian, cafe] = await db
    .insert(s.categories)
    .values([
      { slug: "japanese", name: "Japanese", kind: "cuisine" },
      { slug: "italian", name: "Italian", kind: "cuisine" },
      { slug: "cafe", name: "Cafe", kind: "venue_type" },
    ])
    .returning();

  const [ramen, pizza] = await db
    .insert(s.dishes)
    .values([
      { slug: "ramen", name: "Ramen", categoryId: japanese.id, aliases: ["Tonkotsu"] },
      { slug: "pizza", name: "Pizza", categoryId: italian.id },
    ])
    .returning();

  const place = (shortId: string, name: string, extra: Partial<typeof s.places.$inferInsert> = {}) => ({
    shortId,
    slug: shortId,
    name,
    countryCode: "nz",
    cityId: auckland.id,
    location: point(174.76, -36.85),
    ...extra,
  });

  const [ramenYa, pizzaPlace, cornerCafe, aardvark, closedSushi, wellingtonRamen] = await db
    .insert(s.places)
    .values([
      // Highest score: first.
      place("ramenya", "Ramen Ya", { areaId: ponsonby.id, address: "1 Ponsonby Rd", website: "https://ramen.example" }),
      // Lower score: second.
      // About 900 m east of the others: second in Ramen Ya's "nearby".
      place("pizzapl", "Pizza Place", { areaId: mtEden.id, location: point(174.77, -36.85) }),
      // No score, but website + hours + address: ranks above a bare place that isn't an editorial pick.
      place("cornercf", "Corner Cafe", {
        address: "2 Queen St",
        website: "https://cafe.example",
        hours: toPlaceHours("Mo-Fr 07:00-15:00", "osm", "ODbL-1.0"),
      }),
      // No score, no details, but an editorial pick: above Corner Cafe in city lists.
      // About 12 km away: outside the 2 km "nearby" radius.
      place("aardvark", "Aardvark Eats", { location: point(174.89, -36.85) }),
      // Closed: never listed.
      place("closedsu", "Closed Sushi", { status: "closed" }),
      // Other city: never listed for Auckland.
      place("wgtnrmn", "Wellington Ramen", { cityId: wellington.id, location: point(174.78, -41.29) }),
      // Macron in a place name, in another city so Auckland lists are unchanged.
      place("kourakit", "Kōura Kitchen", { cityId: wellington.id, location: point(174.78, -41.29) }),
    ])
    .returning();

  await db.insert(s.placeCategories).values([
    { placeId: ramenYa.id, categoryId: japanese.id },
    { placeId: pizzaPlace.id, categoryId: italian.id },
    { placeId: cornerCafe.id, categoryId: cafe.id },
    { placeId: closedSushi.id, categoryId: japanese.id },
    { placeId: wellingtonRamen.id, categoryId: japanese.id },
  ]);

  await db.insert(s.placeDishes).values([
    { placeId: ramenYa.id, dishId: ramen.id },
    { placeId: pizzaPlace.id, dishId: pizza.id },
    { placeId: closedSushi.id, dishId: ramen.id },
    { placeId: wellingtonRamen.id, dishId: ramen.id },
  ]);

  await db.insert(s.placeScores).values([
    { placeId: ramenYa.id, score: 4.5, weightTotal: 10, reviewCount: 10 },
    { placeId: pizzaPlace.id, score: 3.9, weightTotal: 8, reviewCount: 8 },
    { placeId: wellingtonRamen.id, score: 4.9, weightTotal: 12, reviewCount: 12 },
    { placeId: aardvark.id, score: null, weightTotal: 0, reviewCount: 0, editorialRank: 1 },
  ]);
}
