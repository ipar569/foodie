/**
 * Load a city's normalised OSM places and suburbs into the database. Used by scripts/seed.ts;
 * kept here (with the database passed in) so integration tests can seed a city too.
 *
 * Idempotent: re-running updates existing rows (places are keyed by a stable id derived
 * from their OSM id, so URLs don't change between runs).
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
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
} from "@/db/schema";
import type { CountryConfig } from "@/config/regions";
import { toPlaceHours } from "@/lib/hours";
import type { NormalisedPlace, NormalisedSuburb } from "./normalise";
import type { OsmRegion } from "./regions";

const CHUNK = 500;
/** A place farther than this from every suburb point of its city gets no suburb. */
export const NEAREST_AREA_MAX_METRES = 6000;

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function chunks<T>(xs: T[], n = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

const point = (lon: number, lat: number) => ({ x: lon, y: lat });

export type SeedResult = {
  /** Places written (inserted or updated). */
  places: number;
  /** Places this run added to a city that already had places, i.e. stamped first_seen_at. */
  newPlaces: number;
};

export async function seedCity(
  d: Db,
  r: OsmRegion,
  c: CountryConfig,
  osmPlaces: NormalisedPlace[],
  suburbs: NormalisedSuburb[],
  log: (msg: string) => void = console.log,
): Promise<SeedResult> {
  return d.transaction(async (tx) => {
    /* Geography */
    await tx
      .insert(countries)
      .values({
        code: c.code,
        name: c.name,
        currency: c.currency,
        locale: c.locale,
        timezone: c.timezone,
        isLive: true,
      })
      .onConflictDoUpdate({ target: countries.code, set: { name: c.name, isLive: true } });

    const [region] = await tx
      .insert(regions)
      .values({ countryCode: c.code, slug: r.regionSlug, name: r.regionName })
      .onConflictDoUpdate({ target: [regions.countryCode, regions.slug], set: { name: r.regionName } })
      .returning({ id: regions.id });

    const [city] = await tx
      .insert(cities)
      .values({
        countryCode: c.code,
        regionId: region.id,
        slug: r.citySlug,
        name: r.cityName,
        centre: point(r.centre.lon, r.centre.lat),
      })
      .onConflictDoUpdate({
        target: [cities.countryCode, cities.slug],
        set: { name: r.cityName, regionId: region.id, centre: point(r.centre.lon, r.centre.lat) },
      })
      .returning({ id: cities.id });

    const areaRows = await tx
      .insert(areas)
      .values(
        suburbs.map((s) => ({ cityId: city.id, slug: s.slug, name: s.name, centre: point(s.lon, s.lat) })),
      )
      .onConflictDoUpdate({
        target: [areas.cityId, areas.slug],
        set: { name: sql`excluded.name`, centre: sql`excluded.centre` },
      })
      .returning({ id: areas.id, slug: areas.slug });
    const areaBySlug = new Map(areaRows.map((a) => [a.slug, a.id]));
    log(`  areas: ${areaRows.length}`);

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
    log(`  categories: ${catRows.length}, dishes: ${dishRows.length}`);

    /* Places. A city's first import is the baseline: those places were already open, so they
       get no first_seen_at. Places that appear in a later refresh are stamped as first seen now. */
    const [{ existing: existingPlaces }] = await tx
      .select({ existing: sql<number>`count(*)::int` })
      .from(places)
      .where(eq(places.cityId, city.id));
    const firstSeenAt = existingPlaces > 0 ? new Date() : null;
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
            areaId:
              (p.suburbName && areaBySlug.get(p.suburbName.toLowerCase().replace(/[^a-z0-9]+/g, "-"))) ||
              null,
            address: p.address,
            location: point(p.lon, p.lat),
            phone: p.phone,
            website: p.website,
            openedOn: p.openedOn,
            firstSeenAt,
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
            // first_seen_at is set on insert only: a refresh must not make an old place look new.
            // Don't overwrite owner-supplied hours with OSM data.
            hours: sql`case when ${places.claimedByUserId} is null then excluded.hours else ${places.hours} end`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: places.id, shortId: places.shortId });
      for (const row of rows) placeIdByShort.set(row.shortId, row.id);
    }
    log(`  places: ${placeIdByShort.size}`);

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
      p.categories.map((x) => ({
        placeId: placeIdByShort.get(p.shortId)!,
        categoryId: catBySlug.get(x.slug)!,
      })),
    );
    for (const batch of chunks(pcRows, 2000))
      await tx.insert(placeCategories).values(batch).onConflictDoNothing();
    log(`  place categories: ${pcRows.length}`);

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
      .flatMap((p) =>
        p.dishes.map((x) => ({ placeId: placeIdByShort.get(p.shortId)!, dishId: dishBySlug.get(x.slug)! })),
      )
      .filter((x) => !existing.has(`${x.placeId}:${x.dishId}`));
    for (const batch of chunks(pdRows, 2000)) await tx.insert(placeDishes).values(batch);
    log(`  new place dishes: ${pdRows.length}`);

    /* Places without a matching addr:suburb -> nearest suburb point within range. */
    const fallback = await assignNearestAreas(tx, city.id);
    log(`  nearest-suburb fallback applied to ${fallback} places`);

    const [{ unassigned }] = await tx
      .select({ unassigned: sql<number>`count(*)::int` })
      .from(places)
      .where(and(eq(places.cityId, city.id), isNull(places.areaId)));
    log(`  places with no suburb (rural / >${NEAREST_AREA_MAX_METRES / 1000} km from one): ${unassigned}`);
    const [{ total }] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(places)
      .where(eq(places.cityId, city.id));
    return { places: placeIdByShort.size, newPlaces: firstSeenAt ? total - existingPlaces : 0 };
  });
}

/** Give each place in a city that has no suburb the nearest suburb point within range. Returns how many changed. */
export async function assignNearestAreas(tx: Tx, cityId: string): Promise<number> {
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
    where p.city_id = ${cityId} and p.area_id is null
  `);
  return res.rowCount ?? 0;
}
