/** Stores a batch of engagement events with one insert. */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { EngagementEvent } from "./events";

/**
 * Events for places, dishes or cities we don't have are skipped. The time is cut to the hour:
 * enough for trending, and too coarse to tell which events came from the same visitor.
 */
export async function recordEvents(events: EngagementEvent[]): Promise<void> {
  await db().execute(sql`
    with e as (
      select * from jsonb_to_recordset(${JSON.stringify(events)}::jsonb)
        as x(type engagement_type, place text, dish text, country text, city text)
    )
    insert into engagement_event (place_id, dish_id, city_id, type, occurred_at)
    select p.id, null::uuid, null::uuid, e.type, date_trunc('hour', now())
    from e join place p on p.short_id = e.place
    union all
    select null::uuid, d.id, c.id, e.type, date_trunc('hour', now())
    from e
    join dish d on d.slug = e.dish
    join city c on c.country_code = e.country and c.slug = e.city
  `);
}
