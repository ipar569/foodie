/**
 * Place page queries. Cached for an hour like the city lists; tagged per place so an owner
 * edit (M4) can refresh one page without touching the rest.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { readPlaceHours, type PlaceHours } from "@/lib/hours";

export type Named = { slug: string; name: string };

export interface PlaceDetail {
  shortId: string;
  slug: string;
  name: string;
  status: "open" | "temporarily_closed" | "closed";
  countryCode: string;
  city: Named | null;
  suburb: Named | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  priceLevel: number | null;
  lng: number;
  lat: number;
  hours: PlaceHours | null;
  score: number | null;
  reviewCount: number;
  cuisines: Named[];
  venueTypes: Named[];
  dishes: Named[];
}

export type NearbyPlace = {
  shortId: string;
  slug: string;
  name: string;
  suburb: string | null;
  score: number | null;
  /** Straight-line distance in metres. */
  distance: number;
};

/** How far "nearby" reaches, in metres. */
export const NEARBY_RADIUS = 2000;
export const NEARBY_LIMIT = 6;

type Row = Omit<PlaceDetail, "hours" | "city" | "suburb"> & {
  hours: unknown;
  citySlug: string | null;
  cityName: string | null;
  suburbSlug: string | null;
  suburbName: string | null;
};

export async function getPlace(shortId: string): Promise<PlaceDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`place:${shortId}`);

  const {
    rows: [r],
  } = await db().execute<Row>(sql`
    select
      p.short_id as "shortId",
      p.slug,
      p.name,
      p.status,
      p.country_code as "countryCode",
      ci.slug as "citySlug",
      ci.name as "cityName",
      a.slug as "suburbSlug",
      a.name as "suburbName",
      p.address,
      p.phone,
      p.website,
      p.price_level as "priceLevel",
      st_x(p.location) as lng,
      st_y(p.location) as lat,
      p.hours,
      s.score,
      coalesce(s.review_count, 0)::int as "reviewCount",
      coalesce((
        select json_agg(json_build_object('slug', c.slug, 'name', c.name) order by c.name)
        from place_category pc join category c on c.id = pc.category_id
        where pc.place_id = p.id and c.kind = 'cuisine'
      ), '[]') as cuisines,
      coalesce((
        select json_agg(json_build_object('slug', c.slug, 'name', c.name) order by c.name)
        from place_category pc join category c on c.id = pc.category_id
        where pc.place_id = p.id and c.kind = 'venue_type'
      ), '[]') as "venueTypes",
      coalesce((
        select json_agg(json_build_object('slug', d.slug, 'name', d.name) order by d.name)
        from place_dish pd join dish d on d.id = pd.dish_id
        where pd.place_id = p.id
      ), '[]') as dishes
    from place p
    left join city ci on ci.id = p.city_id
    left join area a on a.id = p.area_id
    left join place_score s on s.place_id = p.id
    where p.short_id = ${shortId}
  `);
  if (!r) return null;

  const { citySlug, cityName, suburbSlug, suburbName, hours, ...rest } = r;
  return {
    ...rest,
    city: citySlug && cityName ? { slug: citySlug, name: cityName } : null,
    suburb: suburbSlug && suburbName ? { slug: suburbSlug, name: suburbName } : null,
    hours: readPlaceHours(hours),
  };
}

/** Open places within NEARBY_RADIUS of a place, nearest first. */
export async function getNearbyPlaces(shortId: string): Promise<NearbyPlace[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`place:${shortId}`);

  const { rows } = await db().execute<NearbyPlace>(sql`
    select
      n.short_id as "shortId",
      n.slug,
      n.name,
      a.name as suburb,
      s.score,
      round(st_distance(n.location::geography, p.location::geography))::int as distance
    from place p
    join place n on n.id <> p.id and n.status = 'open'
      and st_dwithin(n.location::geography, p.location::geography, ${NEARBY_RADIUS})
    left join area a on a.id = n.area_id
    left join place_score s on s.place_id = n.id
    where p.short_id = ${shortId}
    order by distance, s.score desc nulls last, n.name
    limit ${NEARBY_LIMIT}
  `);
  return [...rows];
}
