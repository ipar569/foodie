/**
 * "New openings": open places that opened, or that a catalogue refresh first found, in the
 * last NEW_OPENING_DAYS days. OSM rarely records opening dates, so most come from
 * place.first_seen_at, which a city's first import leaves empty: right after a fresh seed
 * this is empty rather than listing the whole catalogue as new.
 */
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const NEW_OPENING_DAYS = 90;

export type NewOpening = {
  shortId: string;
  slug: string;
  name: string;
  suburb: string | null;
  /** YYYY-MM-DD: the opening date when known, else the local date the place was first seen. */
  since: string;
  /** True when `since` is a known opening date, false when it is when we first saw the place. */
  openedOnKnown: boolean;
};

/** Newest first. A known opening date wins over first-seen: an old place newly mapped isn't new. */
export async function listNewOpenings(country: string, city: string, limit = 30): Promise<NewOpening[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`city:${country}:${city}`);

  const { rows } = await db().execute<NewOpening>(sql`
    with c as (
      select ci.id, co.timezone, (now() at time zone co.timezone)::date as today
      from city ci join country co on co.code = ci.country_code
      where ci.country_code = ${country} and ci.slug = ${city}
    ),
    recent as (
      select
        p.short_id, p.slug, p.name, p.area_id, p.opened_on, c.today,
        coalesce(p.opened_on, (p.first_seen_at at time zone c.timezone)::date) as since
      from place p join c on c.id = p.city_id
      where p.status = 'open' and (p.opened_on is not null or p.first_seen_at is not null)
    )
    select
      r.short_id as "shortId",
      r.slug,
      r.name,
      a.name as suburb,
      to_char(r.since, 'YYYY-MM-DD') as since,
      (r.opened_on is not null) as "openedOnKnown"
    from recent r
    left join area a on a.id = r.area_id
    where r.since > r.today - ${NEW_OPENING_DAYS}::int and r.since <= r.today
    order by r.since desc, r.name, r.short_id
    limit ${limit}
  `);
  return [...rows];
}
