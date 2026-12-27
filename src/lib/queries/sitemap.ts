/**
 * What the sitemap lists. Cached for an hour like the browse pages it points to.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { COUNTRIES } from "@/config/regions";
import { db } from "@/db";
import { PLACES_PER_SITEMAP, type BrowseEntry, type SitemapUrl } from "@/lib/sitemap";
import { placeHref } from "@/lib/links";

/**
 * Every suburb, cuisine and dish page of each live city that has at least one open place:
 * the pages that aren't marked noindex.
 */
export async function listBrowseEntries(): Promise<BrowseEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("sitemap");

  const live = COUNTRIES.flatMap((c) => c.cities.filter((x) => x.live).map((x) => `${c.code}/${x.slug}`));
  if (live.length === 0) return [];
  const { rows } = await db().execute<BrowseEntry>(sql`
    with p as (
      select p.id, p.area_id, ci.country_code as country, ci.slug as city
      from place p join city ci on ci.id = p.city_id
      where p.status = 'open'
        and ci.country_code || '/' || ci.slug in (${sql.join(
          live.map((k) => sql`${k}`),
          sql`, `,
        )})
    )
    select p.country, p.city, 'suburb' as kind, a.slug
    from p join area a on a.id = p.area_id
    union
    select p.country, p.city, 'cuisine', c.slug
    from p join place_category pc on pc.place_id = p.id
    join category c on c.id = pc.category_id and c.kind = 'cuisine'
    union
    select p.country, p.city, 'dish', d.slug
    from p join place_dish pd on pd.place_id = p.id
    join dish d on d.id = pd.dish_id
    order by 1, 2, 3, 4
  `);
  return rows.map((r) => ({ country: r.country, city: r.city, kind: r.kind, slug: r.slug }));
}

/** Places with a page worth listing: all but closed ones (their pages are noindex). */
export async function countSitemapPlaces(): Promise<number> {
  "use cache";
  cacheLife("hours");
  cacheTag("sitemap");

  const {
    rows: [{ n }],
  } = await db().execute<{ n: number }>(sql`select count(*)::int as n from place where status <> 'closed'`);
  return n;
}

/** One chunk (from 1) of place pages, in a stable order, with when each last changed. */
export async function listSitemapPlaces(chunk: number): Promise<SitemapUrl[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("sitemap");

  const { rows } = await db().execute<{ slug: string; shortId: string; lastModified: string }>(sql`
    select slug, short_id as "shortId",
      to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "lastModified"
    from place
    where status <> 'closed'
    order by short_id
    limit ${PLACES_PER_SITEMAP} offset ${(Math.max(1, chunk) - 1) * PLACES_PER_SITEMAP}
  `);
  return rows.map((r) => ({ path: placeHref(r), lastModified: r.lastModified }));
}
