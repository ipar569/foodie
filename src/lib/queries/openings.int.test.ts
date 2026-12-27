import { afterAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { areas, cities, places, regions } from "@/db/schema";
import { getCountry } from "@/config/regions";
import { normaliseAll, type OsmElement } from "@/lib/osm/normalise";
import type { OsmRegion } from "@/lib/osm/regions";
import { seedCity } from "@/lib/osm/seed";
import { listNewOpenings, NEW_OPENING_DAYS } from "./openings";

// A city of its own, seeded here the way `npm run db:seed` seeds Auckland, so the fixture
// cities other tests use are untouched. Removed again after the tests.
const region: OsmRegion = {
  name: "Seedville",
  areas: [{ iso: "NZ-XXX" }],
  country: "nz",
  regionSlug: "seedville",
  regionName: "Seedville",
  citySlug: "seedville",
  cityName: "Seedville",
  centre: { lon: 175.5, lat: -37.5 },
  bbox: [175.4, -37.6, 175.6, -37.4],
};
const nz = getCountry("nz")!;

/** Today's date in New Zealand, plus `days`, as YYYY-MM-DD. */
const nzDate = (days = 0) => {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: nz.timezone }).format(new Date()).split("-");
  return new Date(Date.UTC(+y, +m - 1, +d + days)).toISOString().slice(0, 10);
};

let nextId = 1;
const node = (name: string, tags: Record<string, string> = {}): OsmElement => ({
  type: "node",
  id: 9_000_000_000 + nextId++,
  lat: -37.5,
  lon: 175.5,
  tags: { amenity: "restaurant", name, ...tags },
});
const suburb: OsmElement = {
  type: "node",
  id: 9_100_000_000,
  lat: -37.5,
  lon: 175.5,
  tags: { place: "suburb", name: "Seedville Central" },
};

const seed = (elements: OsmElement[]) => {
  const { places: p, suburbs } = normaliseAll([suburb, ...elements]);
  return seedCity(db(), region, nz, p, suburbs, () => {});
};
const openings = () => listNewOpenings("nz", "seedville");

const original = [node("Long Standing"), node("Old Timer", { start_date: "2015-03" })];
const appeared = node("Just Appeared");
const remapped = node("Newly Mapped Old Place", { start_date: "2010" });
const recentlyOpened = node("Recently Opened", { start_date: nzDate(-5) });
const notYetOpen = node("Opening Soon", { start_date: nzDate(30) });
const longAgo = node("Opened Long Ago", { start_date: nzDate(-NEW_OPENING_DAYS - 1) });

afterAll(async () => {
  const d = db();
  const [city] = await d.select({ id: cities.id }).from(cities).where(eq(cities.slug, "seedville"));
  if (!city) return;
  await d.delete(places).where(eq(places.cityId, city.id));
  await d.delete(areas).where(eq(areas.cityId, city.id));
  await d.delete(cities).where(eq(cities.id, city.id));
  await d.delete(regions).where(inArray(regions.slug, ["seedville"]));
});

describe("listNewOpenings", () => {
  it("is empty for the fixture city", async () => {
    expect(await listNewOpenings("nz", "auckland")).toEqual([]);
  });

  // These run in order: each step re-seeds the same city.
  it("is empty right after a city's first import", async () => {
    expect(await seed(original)).toEqual({ places: 2, newPlaces: 0 });
    expect(await openings()).toEqual([]);
  });

  it("lists places a later import adds, newest first, unless their known opening date says otherwise", async () => {
    const all = [...original, appeared, remapped, recentlyOpened, notYetOpen, longAgo];
    expect(await seed(all)).toEqual({ places: 7, newPlaces: 5 });
    expect(await openings()).toEqual([
      expect.objectContaining({
        name: "Just Appeared",
        since: nzDate(),
        openedOnKnown: false,
        suburb: "Seedville Central",
      }),
      expect.objectContaining({ name: "Recently Opened", since: nzDate(-5), openedOnKnown: true }),
    ]);
  });

  it("keeps first-seen dates when the same data is imported again", async () => {
    const d = db();
    const firstSeen = async () =>
      (
        await d.select({ name: places.name, at: places.firstSeenAt }).from(places).orderBy(places.name)
      ).filter((p) => ["Just Appeared", "Long Standing"].includes(p.name));
    const before = await firstSeen();
    expect(before.find((p) => p.name === "Long Standing")?.at).toBeNull();

    const all = [...original, appeared, remapped, recentlyOpened, notYetOpen, longAgo];
    expect(await seed(all)).toEqual({ places: 7, newPlaces: 0 });
    expect(await firstSeen()).toEqual(before);
    expect((await openings()).map((o) => o.name)).toEqual(["Just Appeared", "Recently Opened"]);
  });

  it("returns nothing for an unknown city", async () => {
    expect(await listNewOpenings("nz", "nowhere")).toEqual([]);
  });
});
