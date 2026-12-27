/**
 * Open places near a point, for "Near you" (M1-13). Cached for an hour per rounded point (see
 * src/lib/nearby.ts): rankings change nightly at most.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { NEAR_RADIUS_M } from "@/lib/nearby";

export type NearPlace = {
  shortId: string;
  slug: string;
  name: string;
  suburb: string | null;
  score: number | null;
  /** Metres from the point, rounded. */
  distance: number;
};

/**
 * Well-ranked places close by: open places within NEAR_RADIUS_M, best score first, then editorial
 * picks, then nearest (so with few scores yet, mostly nearest first).
 */
export async function listPlacesNear(lat: number, lon: number, limit: number): Promise<NearPlace[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("nearby");

  // A box around the point first, so the geometry index on place.location does the narrowing.
  const dLat = NEAR_RADIUS_M / 111_000;
  const dLon = NEAR_RADIUS_M / (111_000 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  const { rows } = await db().execute<NearPlace>(sql`
    with here as (select st_setsrid(st_makepoint(${lon}, ${lat}), 4326)::geography as g)
    select
      p.short_id as "shortId",
      p.slug,
      p.name,
      a.name as suburb,
      s.score,
      round(st_distance(p.location::geography, here.g))::int as distance
    from place p
    cross join here
    left join area a on a.id = p.area_id
    left join place_score s on s.place_id = p.id
    where p.status = 'open'
      and p.location && st_makeenvelope(${lon - dLon}, ${lat - dLat}, ${lon + dLon}, ${lat + dLat}, 4326)
      and st_dwithin(p.location::geography, here.g, ${NEAR_RADIUS_M})
    order by s.score desc nulls last, s.editorial_rank nulls last, distance, p.name, p.short_id
    limit ${limit}
  `);
  return [...rows];
}
