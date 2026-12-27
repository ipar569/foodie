/**
 * Editorial lists for a city, with their places read from the database (current name,
 * suburb and score). A pick that is missing, closed or in another city is left out rather
 * than shown wrong; `npm run lists:check` reports it.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { listsForCity, type EditorialList } from "@/lib/editorial";
import { EDITORIAL_LISTS } from "@/lib/editorial/lists";

export type EditorialListPlace = {
  shortId: string;
  slug: string;
  name: string;
  suburb: string | null;
  score: number | null;
  note: string | null;
};

export type EditorialListView = {
  slug: string;
  title: string;
  blurb: string;
  places: EditorialListPlace[];
};

type Row = Omit<EditorialListPlace, "note">;

/** The repo's editorial lists for a city, in file-name order. */
export async function getEditorialLists(country: string, city: string): Promise<EditorialListView[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);
  return resolveEditorialLists(EDITORIAL_LISTS, country, city);
}

/** `lists` resolved against the database. Exported for tests, which pass their own lists. */
export async function resolveEditorialLists(
  lists: EditorialList[],
  country: string,
  city: string,
): Promise<EditorialListView[]> {
  const mine = listsForCity(lists, country, city);
  const ids = [...new Set(mine.flatMap((l) => l.places.map((p) => p.id)))];
  if (!ids.length) return [];

  const { rows } = await db().execute<Row>(sql`
    select p.short_id as "shortId", p.slug, p.name, a.name as suburb, s.score
    from place p
    join city ci on ci.id = p.city_id
    left join area a on a.id = p.area_id
    left join place_score s on s.place_id = p.id
    where p.short_id in ${ids} and ci.country_code = ${country} and ci.slug = ${city} and p.status = 'open'
  `);
  const byId = new Map(rows.map((r) => [r.shortId, r]));

  return mine
    .map((l) => ({
      slug: l.slug,
      title: l.title,
      blurb: l.blurb,
      places: l.places.flatMap((p) => {
        const r = byId.get(p.id);
        return r ? [{ ...r, note: p.note ?? null }] : [];
      }),
    }))
    .filter((l) => l.places.length > 0);
}

/** One of the city's editorial lists, or null when it has none by that slug (or none of its places are left). */
export async function getEditorialList(
  country: string,
  city: string,
  slug: string,
): Promise<EditorialListView | null> {
  return (await getEditorialLists(country, city)).find((l) => l.slug === slug) ?? null;
}
