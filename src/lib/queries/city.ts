/**
 * City-level browse queries. Cached for an hour: rankings change nightly at most,
 * and this keeps DB load (and cost) flat as traffic grows.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const PAGE_SIZE = 30;

export type Facet = {
  slug: string;
  name: string;
  count: number;
};

export interface CityOverview {
  total: number;
  cuisines: Facet[];
  dishes: Facet[];
  suburbs: Facet[];
}

export type PlaceRow = {
  shortId: string;
  slug: string;
  name: string;
  suburb: string | null;
  score: number | null;
  lng: number | null;
  lat: number | null;
  cuisines: string[];
  venueTypes: string[];
  dishes: string[];
};

export interface PlaceFilter {
  suburb?: string;
  cuisine?: string;
  dish?: string;
  page?: number;
}

export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

export async function getCityOverview(country: string, city: string): Promise<CityOverview> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);

  const d = db();
  const {
    rows: [{ total }],
  } = await d.execute<{ total: number }>(sql`
    select count(*)::int as total
    from place p join city ci on ci.id = p.city_id
    where ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
  `);
  const cuisines = await d.execute<Facet>(sql`
    select c.slug, c.name, count(*)::int as count
    from place p
    join city ci on ci.id = p.city_id
    join place_category pc on pc.place_id = p.id
    join category c on c.id = pc.category_id and c.kind = 'cuisine'
    where ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
    group by c.slug, c.name
    order by count desc, c.name
    limit 18
  `);
  const dishes = await d.execute<Facet>(sql`
    select dh.slug, dh.name, count(distinct p.id)::int as count
    from place p
    join city ci on ci.id = p.city_id
    join place_dish pd on pd.place_id = p.id
    join dish dh on dh.id = pd.dish_id
    where ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
    group by dh.slug, dh.name
    order by count desc, dh.name
    limit 14
  `);
  const suburbs = await d.execute<Facet>(sql`
    select a.slug, a.name, count(*)::int as count
    from place p
    join city ci on ci.id = p.city_id
    join area a on a.id = p.area_id
    where ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
    group by a.slug, a.name
    order by count desc, a.name
    limit 24
  `);
  return { total, cuisines: cuisines.rows, dishes: dishes.rows, suburbs: suburbs.rows };
}

export type BrowseKind = "suburb" | "cuisine" | "dish";

/**
 * The display name of a suburb (in the city), cuisine or dish, or null when there is none:
 * the browse pages use it for their heading and to send unknown slugs to "not found".
 */
export async function getBrowseName(
  kind: BrowseKind,
  country: string,
  city: string,
  slug: string,
): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);

  const query = {
    suburb: sql`
      select a.name from area a join city ci on ci.id = a.city_id
      where ci.country_code = ${country} and ci.slug = ${city} and a.slug = ${slug}`,
    cuisine: sql`select name from category where kind = 'cuisine' and slug = ${slug}`,
    dish: sql`select name from dish where slug = ${slug}`,
  }[kind];
  const {
    rows: [row],
  } = await db().execute<{ name: string }>(query);
  return row?.name ?? null;
}

export async function listCityPlaces(
  country: string,
  city: string,
  { suburb, cuisine, dish, page = 1 }: PlaceFilter,
): Promise<{ rows: PlaceRow[]; total: number }> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);

  const offset = (Math.max(1, page) - 1) * PAGE_SIZE;
  const { rows } = await db().execute<PlaceRow & { total: number }>(sql`
    select
      p.short_id as "shortId",
      p.slug,
      p.name,
      a.name as suburb,
      s.score,
      st_x(p.location) as lng,
      st_y(p.location) as lat,
      coalesce(array_agg(distinct c.name) filter (where c.kind = 'cuisine'), '{}') as cuisines,
      coalesce(array_agg(distinct c.name) filter (where c.kind = 'venue_type'), '{}') as "venueTypes",
      coalesce(array_agg(distinct dh.name) filter (where dh.id is not null), '{}') as dishes,
      count(*) over ()::int as total
    from place p
    join city ci on ci.id = p.city_id
    left join area a on a.id = p.area_id
    left join place_score s on s.place_id = p.id
    left join dish_score ds on ${dish ?? null}::text is not null and ds.place_id = p.id
      and ds.dish_id = (select id from dish where slug = ${dish ?? null})
    left join place_category pc on pc.place_id = p.id
    left join category c on c.id = pc.category_id
    left join place_dish pd on pd.place_id = p.id
    left join dish dh on dh.id = pd.dish_id
    where ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
      and (${suburb ?? null}::text is null or a.slug = ${suburb ?? null})
      and (${cuisine ?? null}::text is null or exists (
        select 1 from place_category pc2 join category c2 on c2.id = pc2.category_id
        where pc2.place_id = p.id and c2.slug = ${cuisine ?? null}))
      and (${dish ?? null}::text is null or exists (
        select 1 from place_dish pd2 join dish d2 on d2.id = pd2.dish_id
        where pd2.place_id = p.id and d2.slug = ${dish ?? null}))
    group by p.id, a.name, s.score, s.editorial_rank, ds.score
    order by
      -- Filtered by dish: the dish's own score first (empty until reviews arrive, M3).
      ds.score desc nulls last,
      s.score desc nulls last,
      -- Until reviews arrive, editorial picks (best list position first), then places with more
      -- complete info (allowed, first-party signals). See docs/RANKING.md.
      s.editorial_rank nulls last,
      ((p.website is not null)::int + (p.hours is not null)::int + (p.address is not null)::int
        + (count(c.id) filter (where c.kind = 'cuisine') > 0)::int) desc,
      p.name
    limit ${PAGE_SIZE} offset ${offset}
  `);
  return {
    rows: rows.map((r) => ({
      shortId: r.shortId,
      slug: r.slug,
      name: r.name,
      suburb: r.suburb,
      score: r.score,
      lng: r.lng,
      lat: r.lat,
      cuisines: r.cuisines,
      venueTypes: r.venueTypes,
      dishes: r.dishes,
    })),
    total: rows[0]?.total ?? 0,
  };
}

export interface SearchFacets {
  cuisines: Facet[];
  dishes: Facet[];
  suburbs: Facet[];
}

/**
 * Every cuisine, dish and suburb with an open place in the city, by name: the search page's
 * filter menus. Unlike getCityOverview, not cut to the most common.
 */
export async function getSearchFacets(country: string, city: string): Promise<SearchFacets> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);

  const d = db();
  const open = sql`ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'`;
  const [cuisines, dishes, suburbs] = await Promise.all([
    d.execute<Facet>(sql`
      select c.slug, c.name, count(*)::int as count
      from place p
      join city ci on ci.id = p.city_id
      join place_category pc on pc.place_id = p.id
      join category c on c.id = pc.category_id and c.kind = 'cuisine'
      where ${open}
      group by c.slug, c.name
      order by c.name, c.slug
    `),
    d.execute<Facet>(sql`
      select dh.slug, dh.name, count(distinct p.id)::int as count
      from place p
      join city ci on ci.id = p.city_id
      join place_dish pd on pd.place_id = p.id
      join dish dh on dh.id = pd.dish_id
      where ${open}
      group by dh.slug, dh.name
      order by dh.name, dh.slug
    `),
    d.execute<Facet>(sql`
      select a.slug, a.name, count(*)::int as count
      from place p
      join city ci on ci.id = p.city_id
      join area a on a.id = p.area_id
      where ${open}
      group by a.slug, a.name
      order by a.name, a.slug
    `),
  ]);
  return { cuisines: cuisines.rows, dishes: dishes.rows, suburbs: suburbs.rows };
}
