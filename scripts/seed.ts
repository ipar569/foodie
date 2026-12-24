/**
 * Seed a city from a cached OSM extract (see scripts/fetch-osm.ts).
 *
 *   npm run osm:fetch            # once, or to refresh
 *   npm run db:seed              # Auckland
 *
 * Idempotent: re-running updates existing rows (places are keyed by a stable id
 * derived from their OSM id, so URLs don't change between runs).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../src/db";
import {
  areas,
  categories,
  cities,
  countries,
  dishes,
  externalRefs,
  placeCategories,
  placeDishes,
  places,
  regions,
} from "../src/db/schema";
import { getCountry } from "../src/config/regions";
import { toPlaceHours } from "../src/lib/hours";
import { normaliseAll, type OsmElement } from "../src/lib/osm/normalise";
import { OSM_REGIONS } from "../src/lib/osm/regions";

const CHUNK = 500;
const NEAREST_AREA_MAX_METRES = 6000;

function chunks<T>(xs: T[], n = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

const point = (lon: number, lat: number) => ({ x: lon, y: lat });

async function main() {
  const key = process.argv[2] ?? "auckland";
  const r = OSM_REGIONS[key];
  if (!r) throw new Error(`Unknown region "${key}"`);
  const c = getCountry(r.country);
  if (!c) throw new Error(`Country "${r.country}" missing from src/config/regions.ts`);

  const file = path.join("data", "osm", `${key}.json`);
  const raw = JSON.parse(await readFile(file, "utf8")) as { elements: OsmElement[]; osmBase?: string };
  const { places: osmPlaces, suburbs } = normaliseAll(raw.elements);
  console.log(`${file}: ${osmPlaces.length} places, ${suburbs.length} suburbs (OSM data as of ${raw.osmBase ?? "?"})`);

  const d = db();

  await d.transaction(async (tx) => {
    /* Geography */
    await tx
      .insert(countries)
      .values({ code: c.code, name: c.name, currency: c.currency, locale: c.locale, timezone: c.timezone, isLive: true })
      .onConflictDoUpdate({ target: countries.code, set: { name: c.name, isLive: true } });

    const [region] = await tx
      .insert(regions)
      .values({ countryCode: c.code, slug: r.regionSlug, name: r.regionName })
      .onConflictDoUpdate({ target: [regions.countryCode, regions.slug], set: { name: r.regionName } })
      .returning({ id: regions.id });

    const [city] = await tx
      .insert(cities)
      .values({ countryCode: c.code, regionId: region.id, slug: r.citySlug, name: r.cityName, centre: point(r.centre.lon, r.centre.lat) })
      .onConflictDoUpdate({
        target: [cities.countryCode, cities.slug],
        set: { name: r.cityName, regionId: region.id, centre: point(r.centre.lon, r.centre.lat) },
      })
      .returning({ id: cities.id });

    const areaRows = await tx
      .insert(areas)
      .values(suburbs.map((s) => ({ cityId: city.id, slug: s.slug, name: s.name, centre: point(s.lon, s.lat) })))
      .onConflictDoUpdate({
        target: [areas.cityId, areas.slug],
        set: { name: sql`excluded.name`, centre: sql`excluded.centre` },
      })
      .returning({ id: areas.id, slug: areas.slug });
    const areaBySlug = new Map(areaRows.map((a) => [a.slug, a.id]));
    console.log(`  areas: ${areaRows.length}`);

    /* Categories & dishes */
    const allCats = new Map(osmPlaces.flatMap((p) => p.categories).map((x) => [x.slug, x]));
    const catRows = await tx
      .insert(categories)
      .values([...allCats.values()])
      .onConflictDoUpdate({ target: categories.slug, set: { name: sql`excluded.name` } })
      .returning({ id: categories.id, slug: categories.slug });
    const catBySlug = new Map(catRows.map((x) => [x.slug, x.id]));

    const allDishes = new Map(osmPlaces.flatMap((p) => p.dishes).map((x) => [x.slug, x]));
    const dishRows = allDishes.size
      ? await tx
          .insert(dishes)
          .values([...allDishes.values()])
          .onConflictDoUpdate({ target: dishes.slug, set: { name: sql`excluded.name` } })
          .returning({ id: dishes.id, slug: dishes.slug })
      : [];
    const dishBySlug = new Map(dishRows.map((x) => [x.slug, x.id]));
    console.log(`  categories: ${catRows.length}, dishes: ${dishRows.length}`);

    /* Places */
    const placeIdByShort = new Map<string, string>();
    for (const batch of chunks(osmPlaces)) {
      const rows = await tx
        .insert(places)
        .values(
          batch.map((p) => ({
            shortId: p.shortId,
            slug: p.slug,
            name: p.name,
            countryCode: c.code,
            cityId: city.id,
            areaId: (p.suburbName && areaBySlug.get(p.suburbName.toLowerCase().replace(/[^a-z0-9]+/g, "-"))) || null,
            address: p.address,
            location: point(p.lon, p.lat),
            phone: p.phone,
            website: p.website,
            openedOn: p.openedOn,
            hours: p.openingHours ? toPlaceHours(p.openingHours, "osm", "ODbL-1.0") : null,
          })),
        )
        .onConflictDoUpdate({
          target: places.shortId,
          set: {
            slug: sql`excluded.slug`,
            name: sql`excluded.name`,
            cityId: sql`excluded.city_id`,
            areaId: sql`excluded.area_id`,
            address: sql`excluded.address`,
            location: sql`excluded.location`,
            phone: sql`excluded.phone`,
            website: sql`excluded.website`,
            openedOn: sql`excluded.opened_on`,
            // Don't overwrite owner-supplied hours with OSM data.
            hours: sql`case when ${places.claimedByUserId} is null then excluded.hours else ${places.hours} end`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: places.id, shortId: places.shortId });
      for (const row of rows) placeIdByShort.set(row.shortId, row.id);
    }
    console.log(`  places: ${placeIdByShort.size}`);

    /* Source links */
    for (const batch of chunks(osmPlaces)) {
      await tx
        .insert(externalRefs)
        .values(
          batch.map((p) => ({
            placeId: placeIdByShort.get(p.shortId)!,
            source: "osm",
            externalId: p.osmId,
            licence: "ODbL-1.0",
            lastSyncedAt: new Date(),
          })),
        )
        .onConflictDoUpdate({
          target: [externalRefs.placeId, externalRefs.source],
          set: { externalId: sql`excluded.external_id`, lastSyncedAt: sql`excluded.last_synced_at` },
        });
    }

    /* Place <-> category: categories are fully derived from OSM, so replace them. */
    const placeIds = [...placeIdByShort.values()];
    for (const ids of chunks(placeIds, 2000)) {
      await tx.delete(placeCategories).where(inArray(placeCategories.placeId, ids));
    }
    const pcRows = osmPlaces.flatMap((p) =>
      p.categories.map((x) => ({ placeId: placeIdByShort.get(p.shortId)!, categoryId: catBySlug.get(x.slug)! })),
    );
    for (const batch of chunks(pcRows, 2000)) await tx.insert(placeCategories).values(batch).onConflictDoNothing();
    console.log(`  place categories: ${pcRows.length}`);

    /* Place <-> dish: add generic (menu_name null) links that don't exist yet; never delete (reviews may reference them). */
    const existing = new Set(
      (
        await tx
          .select({ placeId: placeDishes.placeId, dishId: placeDishes.dishId })
          .from(placeDishes)
          .where(isNull(placeDishes.menuName))
      ).map((x) => `${x.placeId}:${x.dishId}`),
    );
    const pdRows = osmPlaces
      .flatMap((p) => p.dishes.map((x) => ({ placeId: placeIdByShort.get(p.shortId)!, dishId: dishBySlug.get(x.slug)! })))
      .filter((x) => !existing.has(`${x.placeId}:${x.dishId}`));
    for (const batch of chunks(pdRows, 2000)) await tx.insert(placeDishes).values(batch);
    console.log(`  new place dishes: ${pdRows.length}`);

    /* Places without a matching addr:suburb -> nearest suburb point within range. */
    const res = await tx.execute(sql`
      update ${places} p
      set area_id = (
        select a.id from ${areas} a
        where a.city_id = p.city_id
          and a.centre is not null
          and st_dwithin(a.centre::geography, p.location::geography, ${NEAREST_AREA_MAX_METRES})
        order by a.centre <-> p.location
        limit 1
      )
      where p.city_id = ${city.id} and p.area_id is null
    `);
    console.log(`  nearest-suburb fallback applied to ${res.count ?? "?"} places`);

    const [{ unassigned }] = await tx
      .select({ unassigned: sql<number>`count(*)::int` })
      .from(places)
      .where(and(eq(places.cityId, city.id), isNull(places.areaId)));
    console.log(`  places with no suburb (rural / >${NEAREST_AREA_MAX_METRES / 1000} km from one): ${unassigned}`);
  });

  await d.$client.end();
  console.log("Done.");
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
