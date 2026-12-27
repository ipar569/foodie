import { afterAll, describe, expect, it } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  areas,
  categories,
  cities,
  dishes,
  externalRefs,
  placeCategories,
  placeDishes,
  places,
  regions,
} from "@/db/schema";
import { getCountry } from "@/config/regions";
import { normaliseAll, type OsmElement } from "@/lib/osm/normalise";
import type { OsmRegion } from "@/lib/osm/regions";
import { seedCity } from "@/lib/osm/seed";
import { importFsqCity } from "./import";
import type { FsqRow } from "./normalise";

// A city of its own, seeded from OSM the way `npm run db:seed` does, then filled from Foursquare.
const centre = { lon: 176.5, lat: -38.5 };
const region: OsmRegion = {
  name: "Fsqville",
  areas: [{ iso: "NZ-XXX" }],
  country: "nz",
  regionSlug: "fsqville",
  regionName: "Fsqville",
  citySlug: "fsqville",
  cityName: "Fsqville",
  centre,
  bbox: [176.3, -38.7, 176.7, -38.3],
};
const nz = getCountry("nz")!;
const today = new Date("2026-12-27T00:00:00Z");

/** A point `metres` north of the centre. */
const north = (metres: number) => ({ lon: centre.lon, lat: centre.lat + metres / 111_320 });

let osmId = 1;
const osmNode = (name: string, metres: number, tags: Record<string, string> = {}): OsmElement => ({
  type: "node",
  id: 9_200_000_000 + osmId++,
  lat: north(metres).lat,
  lon: centre.lon,
  tags: { amenity: "restaurant", name, ...tags },
});
const suburb: OsmElement = {
  type: "node",
  id: 9_299_999_999,
  ...centre,
  tags: { place: "suburb", name: "Fsqville Central" },
};
const koura = osmNode("Kōura Kitchen", 0, { phone: "+64 7 111 2222" });
const corner = osmNode("Corner Cafe", 60, { amenity: "cafe" });
const seedOsm = (extra: OsmElement[] = []) => {
  const { places: p, suburbs } = normaliseAll([suburb, koura, corner, ...extra]);
  return seedCity(db(), region, nz, p, suburbs, () => {});
};

const row = (id: string, name: string, metres: number, over: Partial<FsqRow> = {}): FsqRow => ({
  fsq_place_id: id,
  name,
  latitude: north(metres).lat,
  longitude: centre.lon,
  address: "1 Main Rd",
  locality: "Fsqville",
  country: "NZ",
  date_refreshed: "2026-11-01",
  date_closed: null,
  tel: null,
  website: null,
  fsq_category_labels: ["Dining and Drinking > Restaurant > Taco Restaurant"],
  unresolved_flags: [],
  ...over,
});

const kouraRow = row("fsq-koura", "Koura", 30);
const taco = row("fsq-taco", "Taco Town", 300);
const tacoAgain = row("fsq-taco-2", "Taco Town", 315);
const far = row("fsq-far", "Hilltop Diner", 10_000);
const bar = row("fsq-bar", "The Tap Room", 400, { fsq_category_labels: ["Dining and Drinking > Bar > Pub"] });
const stale = row("fsq-stale", "Gone Quiet", 500, { date_refreshed: "2024-06-01" });
const first = [kouraRow, taco, tacoAgain, far, bar, stale, kouraRow];

const run = (rows: FsqRow[]) => importFsqCity(db(), region, nz, rows, { today });

async function placeByName(name: string) {
  const d = db();
  const [p] = await d
    .select({ id: places.id, status: places.status, firstSeenAt: places.firstSeenAt, areaId: places.areaId })
    .from(places)
    .innerJoin(cities, eq(cities.id, places.cityId))
    .where(and(eq(cities.slug, "fsqville"), eq(places.name, name)));
  return p;
}
const refs = async (placeId: string) =>
  db()
    .select({ source: externalRefs.source, id: externalRefs.externalId, licence: externalRefs.licence })
    .from(externalRefs)
    .where(eq(externalRefs.placeId, placeId))
    .orderBy(externalRefs.source);

afterAll(async () => {
  const d = db();
  const [city] = await d.select({ id: cities.id }).from(cities).where(eq(cities.slug, "fsqville"));
  if (!city) return;
  await d.delete(places).where(eq(places.cityId, city.id));
  await d.delete(areas).where(eq(areas.cityId, city.id));
  await d.delete(cities).where(eq(cities.id, city.id));
  await d.delete(regions).where(inArray(regions.slug, ["fsqville"]));
});

// These run in order: each step imports into the same city.
describe("importFsqCity", () => {
  it("needs the city seeded from OSM first", async () => {
    await expect(run(first)).rejects.toThrow("npm run db:seed -- fsqville");
  });

  it("links places we have, adds the ones we don't, and says why it skipped the rest", async () => {
    await seedOsm();
    expect(await run(first)).toEqual({
      rows: 7,
      matched: 1,
      added: 1,
      refreshed: 0,
      closed: 0,
      skipped: { duplicate: 2, far_from_suburbs: 1, not_food: 1, stale: 1 },
      skippedLevel2: { Bar: 1 },
      unmappedLevel2: {},
      possibleDuplicates: [],
    });

    const k = await placeByName("Kōura Kitchen");
    expect(await refs(k.id)).toEqual([
      { source: "foursquare", id: "fsq-koura", licence: "Apache-2.0" },
      { source: "osm", id: `node/${koura.id}`, licence: "ODbL-1.0" },
    ]);

    const t = await placeByName("Taco Town");
    expect(t).toMatchObject({ status: "open", firstSeenAt: null }); // a city's first import isn't "new"
    expect(t.areaId).not.toBeNull();
    expect(await refs(t.id)).toEqual([{ source: "foursquare", id: "fsq-taco", licence: "Apache-2.0" }]);
    const cats = await db()
      .select({ slug: categories.slug })
      .from(placeCategories)
      .innerJoin(categories, eq(categories.id, placeCategories.categoryId))
      .where(eq(placeCategories.placeId, t.id))
      .orderBy(categories.slug);
    expect(cats.map((c) => c.slug)).toEqual(["mexican", "restaurant"]);
    const ds = await db()
      .select({ slug: dishes.slug })
      .from(placeDishes)
      .innerJoin(dishes, eq(dishes.id, placeDishes.dishId))
      .where(eq(placeDishes.placeId, t.id));
    expect(ds.map((x) => x.slug)).toEqual(["tacos"]);
  });

  it("changes nothing when the same export is imported again", async () => {
    const before = await placeByName("Taco Town");
    expect(await run(first)).toMatchObject({ matched: 1, added: 0, refreshed: 1 });
    expect(await placeByName("Taco Town")).toEqual(before);
  });

  it("closes a place it added when Foursquare marks it closed, and dates later additions", async () => {
    const pho = row("fsq-pho", "Pho Corner", 700, {
      fsq_category_labels: ["Dining and Drinking > Restaurant > Vietnamese Restaurant"],
    });
    const report = await run([kouraRow, { ...taco, date_closed: "2026-12-01" }, pho]);
    expect(report).toMatchObject({ matched: 1, added: 1, closed: 1, skipped: { closed: 1 } });
    expect((await placeByName("Taco Town")).status).toBe("closed");
    expect((await placeByName("Pho Corner")).firstSeenAt).not.toBeNull();
  });

  it("reports a place it added once OSM lists it too, and reopens it", async () => {
    await seedOsm([osmNode("Taco Town", 305)]);
    const report = await run([kouraRow, taco]);
    expect(report.possibleDuplicates).toEqual([
      expect.objectContaining({ added: "Taco Town", osm: "Taco Town" }),
    ]);
    expect((await placeByName("Pho Corner")).status).toBe("open"); // missing from an export: left alone
    const [t] = await db()
      .select({ status: places.status })
      .from(places)
      .innerJoin(externalRefs, eq(externalRefs.placeId, places.id))
      .where(and(eq(externalRefs.source, "foursquare"), eq(externalRefs.externalId, "fsq-taco")));
    expect(t.status).toBe("open");
  });
});
