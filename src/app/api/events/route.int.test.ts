import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { POST } from "./route";

// Data: test/integration/fixture.ts
const post = (body: string, headers: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/events", { method: "POST", body, headers }));

const stored = async () =>
  (
    await db().execute(sql`
      select e.type, p.short_id as place, d.slug as dish, c.slug as city,
        e.occurred_at = date_trunc('hour', e.occurred_at) as "onTheHour",
        now() - e.occurred_at < interval '61 minutes' as recent
      from engagement_event e
      left join place p on p.id = e.place_id
      left join dish d on d.id = e.dish_id
      left join city c on c.id = e.city_id
      order by e.type, p.short_id, d.slug`)
  ).rows;

describe("POST /api/events", () => {
  // Only this file writes events.
  beforeEach(() => db().execute(sql`truncate engagement_event`));

  it("stores a batch, with the time cut to the hour", async () => {
    const res = await post(
      JSON.stringify({
        events: [
          { type: "view", place: "ramenya" },
          { type: "view", dish: "ramen", country: "nz", city: "wellington" },
          { type: "share", place: "ramenya" },
        ],
      }),
      { "sec-fetch-site": "same-origin" },
    );
    expect(res.status).toBe(204);
    const when = { onTheHour: true, recent: true };
    expect(await stored()).toEqual([
      { type: "view", place: "ramenya", dish: null, city: null, ...when },
      { type: "view", place: null, dish: "ramen", city: "wellington", ...when },
      { type: "share", place: "ramenya", dish: null, city: null, ...when },
    ]);
  });

  it("skips places, dishes and cities we don't have", async () => {
    const res = await post(
      JSON.stringify({
        events: [
          { type: "view", place: "nosuch" },
          { type: "view", dish: "nosuch", country: "nz", city: "auckland" },
          { type: "view", dish: "ramen", country: "nz", city: "nosuch" },
          { type: "view", place: "pizzapl" },
        ],
      }),
    );
    expect(res.status).toBe(204);
    expect((await stored()).map((e) => e.place)).toEqual(["pizzapl"]);
  });

  it("has no column that could hold anything about the visitor", async () => {
    const { rows } = await db().execute<{ name: string }>(sql`
      select column_name as name from information_schema.columns
      where table_name = 'engagement_event' order by 1`);
    expect(rows.map((r) => r.name)).toEqual(["city_id", "dish_id", "id", "occurred_at", "place_id", "type"]);
  });

  it("refuses a bad body and other sites' pages, and stores nothing", async () => {
    for (const body of ["not json", "{}", JSON.stringify({ events: [{ type: "review", place: "ramenya" }] })])
      expect((await post(body)).status).toBe(400);
    const ok = JSON.stringify({ events: [{ type: "view", place: "ramenya" }] });
    for (const site of ["cross-site", "same-site"])
      expect((await post(ok, { "sec-fetch-site": site })).status).toBe(403);
    expect(await stored()).toEqual([]);
  });
});
