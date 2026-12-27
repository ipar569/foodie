/**
 * Fill gaps in a city's OSM catalogue from Foursquare OS Places (decision 4, M1-15). Used by
 * scripts/import-fsq.ts; the database is passed in so integration tests can run it too.
 *
 * For each Foursquare place in the export:
 * - one we already have from OSM gets an `external_ref` (source "foursquare", licence Apache-2.0)
 *   and nothing else changes: OSM stays the source of its details;
 * - one we don't have is added as a place of its own, keyed by a short id derived from its
 *   Foursquare id so its URL survives re-imports;
 * - the rest are skipped, with a reason, for the report.
 *
 * Re-running is safe. Links to OSM places are worked out again each time. Nothing is ever
 * deleted (every table that points at a place cascades, so a delete would take reviews with it):
 * a place we added that OSM later lists too is reported as a possible duplicate for a person to
 * sort out, and one Foursquare now marks closed is set to closed.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  areas,
  categories,
  cities,
  dishes,
  externalRefs,
  placeCategories,
  placeDishes,
  places,
} from "@/db/schema";
import type { CountryConfig } from "@/config/regions";
import { shortIdFor } from "@/lib/osm/normalise";
import type { OsmRegion } from "@/lib/osm/regions";
import { assignNearestAreas, NEAREST_AREA_MAX_METRES } from "@/lib/osm/seed";
import { distanceMetres, findMatch, type Candidate } from "./match";
import {
  MAX_AGE_DAYS,
  normaliseFsq,
  unmappedLevel2,
  type FsqPlace,
  type FsqRow,
  type SkipReason,
} from "./normalise";

export const FSQ_SOURCE = "foursquare";
export const FSQ_LICENCE = "Apache-2.0";

export type ImportSkip = SkipReason | "duplicate" | "far_from_suburbs";

export interface ImportReport {
  rows: number;
  /** Linked to a place we already had from OSM. */
  matched: number;
  /** New places added this run. */
  added: number;
  /** Places added by an earlier run, refreshed. */
  refreshed: number;
  /** Places added by an earlier run that Foursquare now says are closed or gone. */
  closed: number;
  skipped: Partial<Record<ImportSkip, number>>;
  /** Second-level categories of rows skipped as not food, with counts. */
  skippedLevel2: Record<string, number>;
  /** Second-level categories kept as restaurants without a mapping of their own, with counts. */
  unmappedLevel2: Record<string, number>;
  /** Places we added earlier that now look like an OSM place. */
  possibleDuplicates: { added: string; osm: string; shortId: string }[];
}

type CityPlace = Candidate & { shortId: string; status: string; osmId: string | null; fsqId: string | null };

const CHUNK = 500;
function chunks<T>(xs: T[], n = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}
const bump = (o: Record<string, number>, k: string) => (o[k] = (o[k] ?? 0) + 1);
const point = (lon: number, lat: number) => ({ x: lon, y: lat });

export async function importFsqCity(
  d: Db,
  r: OsmRegion,
  c: CountryConfig,
  rows: FsqRow[],
  { today = new Date(), maxAgeDays = MAX_AGE_DAYS }: { today?: Date; maxAgeDays?: number } = {},
): Promise<ImportReport> {
  return d.transaction(async (tx) => {
    const [city] = await tx
      .select({ id: cities.id })
      .from(cities)
      .where(and(eq(cities.countryCode, c.code), eq(cities.slug, r.citySlug)));
    if (!city)
      throw new Error(`${r.cityName} isn't in the database yet: run npm run db:seed -- ${r.citySlug} first`);

    const existing = (
      await tx.execute<{
        id: string;
        short_id: string;
        name: string;
        lon: number;
        lat: number;
        phone: string | null;
        website: string | null;
        status: string;
        osm_id: string | null;
        fsq_id: string | null;
      }>(sql`
        select p.id, p.short_id, p.name, st_x(p.location) as lon, st_y(p.location) as lat,
               p.phone, p.website, p.status,
               (select external_id from ${externalRefs} e where e.place_id = p.id and e.source = 'osm') as osm_id,
               (select external_id from ${externalRefs} e where e.place_id = p.id and e.source = ${FSQ_SOURCE}) as fsq_id
        from ${places} p
        where p.city_id = ${city.id}
      `)
    ).rows.map((x): CityPlace => ({
      id: x.id,
      shortId: x.short_id,
      name: x.name,
      lon: Number(x.lon),
      lat: Number(x.lat),
      phone: x.phone,
      website: x.website,
      status: x.status,
      osmId: x.osm_id,
      fsqId: x.fsq_id,
    }));
    const osmPlaces = existing.filter((p) => p.osmId);
    const byShortId = new Map(existing.map((p) => [p.shortId, p]));
    const firstImport = !existing.some((p) => p.fsqId && !p.osmId);
    const suburbCentres = (
      await tx
        .select({ lon: sql<number>`st_x(${areas.centre})`, lat: sql<number>`st_y(${areas.centre})` })
        .from(areas)
        .where(eq(areas.cityId, city.id))
    ).map((a) => ({ lon: Number(a.lon), lat: Number(a.lat) }));

    const report: ImportReport = {
      rows: rows.length,
      matched: 0,
      added: 0,
      refreshed: 0,
      closed: 0,
      skipped: {},
      skippedLevel2: {},
      unmappedLevel2: {},
      possibleDuplicates: [],
    };
    const links = new Map<string, string>(); // OSM place id -> Foursquare id
    const toWrite: FsqPlace[] = []; // places we add or refresh
    // Places of our own from Foursquare, from earlier runs and this one: new rows are checked against them.
    const ours: Candidate[] = existing.filter((p) => p.fsqId && !p.osmId);
    const toClose: string[] = [];

    const seen = new Set<string>();
    for (const row of rows) {
      if (seen.has(row.fsq_place_id)) {
        bump(report.skipped, "duplicate");
        continue;
      }
      seen.add(row.fsq_place_id);
      const res = normaliseFsq(row, { country: c.code, bbox: r.bbox, today, maxAgeDays });
      if ("skip" in res) {
        bump(report.skipped, res.skip);
        if (res.level2) bump(report.skippedLevel2, res.level2);
        if (res.skip === "closed" || res.skip === "flagged") {
          const own = byShortId.get(shortIdFor(`fsq:${row.fsq_place_id}`));
          if (own && !own.osmId && own.status !== "closed") toClose.push(own.id);
        }
        continue;
      }
      const p = res.place;
      const unmapped = unmappedLevel2(row);
      if (unmapped) bump(report.unmappedLevel2, unmapped);

      const own = byShortId.get(p.shortId);
      if (own && !own.osmId) {
        toWrite.push(p);
        report.refreshed++;
        const osm = findMatch(p, osmPlaces);
        if (osm) report.possibleDuplicates.push({ added: p.name, osm: osm.name, shortId: p.shortId });
        continue;
      }

      const osm = findMatch(p, osmPlaces);
      if (osm) {
        if (links.has(osm.id)) bump(report.skipped, "duplicate");
        else {
          links.set(osm.id, p.fsqId);
          report.matched++;
        }
        continue;
      }
      const nearest = Math.min(...suburbCentres.map((s) => distanceMetres(p, s)));
      if (!(nearest <= NEAREST_AREA_MAX_METRES)) {
        bump(report.skipped, "far_from_suburbs");
        continue;
      }
      if (findMatch(p, ours)) {
        bump(report.skipped, "duplicate");
        continue;
      }
      ours.push({ ...p, id: p.shortId });
      toWrite.push(p);
      report.added++;
    }

    /* Links to OSM places are derived, so replace them. */
    const osmIds = osmPlaces.map((p) => p.id);
    for (const ids of chunks(osmIds, 2000)) {
      await tx
        .delete(externalRefs)
        .where(and(eq(externalRefs.source, FSQ_SOURCE), inArray(externalRefs.placeId, ids)));
    }
    const now = new Date();
    for (const batch of chunks([...links])) {
      await tx.insert(externalRefs).values(
        batch.map(([placeId, fsqId]) => ({
          placeId,
          source: FSQ_SOURCE,
          externalId: fsqId,
          licence: FSQ_LICENCE,
          lastSyncedAt: now,
        })),
      );
    }

    /* Places of our own from Foursquare. */
    if (toWrite.length) {
      const allCats = new Map(toWrite.flatMap((p) => p.categories).map((x) => [x.slug, x]));
      const catRows = await tx
        .insert(categories)
        .values([...allCats.values()])
        .onConflictDoUpdate({ target: categories.slug, set: { name: sql`${categories.name}` } })
        .returning({ id: categories.id, slug: categories.slug });
      const catBySlug = new Map(catRows.map((x) => [x.slug, x.id]));
      const allDishes = new Map(toWrite.flatMap((p) => p.dishes).map((x) => [x.slug, x]));
      const dishRows = allDishes.size
        ? await tx
            .insert(dishes)
            .values([...allDishes.values()])
            .onConflictDoUpdate({ target: dishes.slug, set: { name: sql`${dishes.name}` } })
            .returning({ id: dishes.id, slug: dishes.slug })
        : [];
      const dishBySlug = new Map(dishRows.map((x) => [x.slug, x.id]));

      const firstSeenAt = firstImport ? null : now;
      const placeIdByShort = new Map<string, string>();
      for (const batch of chunks(toWrite)) {
        const written = await tx
          .insert(places)
          .values(
            batch.map((p) => ({
              shortId: p.shortId,
              slug: p.slug,
              name: p.name,
              countryCode: c.code,
              cityId: city.id,
              address: p.address,
              location: point(p.lon, p.lat),
              phone: p.phone,
              website: p.website,
              firstSeenAt,
            })),
          )
          .onConflictDoUpdate({
            target: places.shortId,
            set: {
              slug: sql`excluded.slug`,
              name: sql`excluded.name`,
              address: sql`excluded.address`,
              location: sql`excluded.location`,
              phone: sql`excluded.phone`,
              website: sql`excluded.website`,
              status: sql`'open'`,
              updatedAt: sql`now()`,
            },
          })
          .returning({ id: places.id, shortId: places.shortId });
        for (const w of written) placeIdByShort.set(w.shortId, w.id);
      }

      for (const batch of chunks(toWrite)) {
        await tx
          .insert(externalRefs)
          .values(
            batch.map((p) => ({
              placeId: placeIdByShort.get(p.shortId)!,
              source: FSQ_SOURCE,
              externalId: p.fsqId,
              licence: FSQ_LICENCE,
              lastSyncedAt: now,
            })),
          )
          .onConflictDoUpdate({
            target: [externalRefs.placeId, externalRefs.source],
            set: { externalId: sql`excluded.external_id`, lastSyncedAt: sql`excluded.last_synced_at` },
          });
      }

      /* Categories come only from Foursquare for these places, so replace them; add dishes, never remove. */
      const ids = [...placeIdByShort.values()];
      for (const batch of chunks(ids, 2000))
        await tx.delete(placeCategories).where(inArray(placeCategories.placeId, batch));
      const pc = toWrite.flatMap((p) =>
        p.categories.map((x) => ({
          placeId: placeIdByShort.get(p.shortId)!,
          categoryId: catBySlug.get(x.slug)!,
        })),
      );
      for (const batch of chunks(pc, 2000))
        await tx.insert(placeCategories).values(batch).onConflictDoNothing();
      const pd = toWrite.flatMap((p) =>
        p.dishes.map((x) => ({ placeId: placeIdByShort.get(p.shortId)!, dishId: dishBySlug.get(x.slug)! })),
      );
      const have = new Set(
        (
          await tx
            .select({ placeId: placeDishes.placeId, dishId: placeDishes.dishId })
            .from(placeDishes)
            .where(and(isNull(placeDishes.menuName), inArray(placeDishes.placeId, ids)))
        ).map((x) => `${x.placeId}:${x.dishId}`),
      );
      const newPd = pd.filter((x) => !have.has(`${x.placeId}:${x.dishId}`));
      for (const batch of chunks(newPd, 2000)) await tx.insert(placeDishes).values(batch);
    }

    for (const batch of chunks(toClose)) {
      await tx.update(places).set({ status: "closed", updatedAt: now }).where(inArray(places.id, batch));
    }
    report.closed = toClose.length;

    await assignNearestAreas(tx, city.id);
    return report;
  });
}
