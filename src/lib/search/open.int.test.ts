import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { hoursStatus, toPlaceHours } from "@/lib/hours";
import { openNowSql, type OpenAt } from "./open";

/** Ask Postgres whether these stored hours are open at `at`. */
async function openInSql(hours: unknown, at: OpenAt): Promise<boolean> {
  const value = hours === null ? sql`null::jsonb` : sql`${JSON.stringify(hours)}::jsonb`;
  const {
    rows: [row],
  } = await db().execute<{ open: boolean }>(sql`select ${openNowSql(value, at)} as open`);
  return row.open;
}

const HOURS = [
  "Mo-Fr 07:00-15:00",
  "Mo-Su 11:00-22:00",
  "Mo-Fr 07:00-11:00,12:00-15:00",
  "Fr-Sa 18:00-02:00",
  "Mo-Su 00:00-24:00",
  "24/7",
  "Tu-Su 17:00+",
  "Sa 20:00-02:00+",
  "Mo-Sa 10:00-14:00; We off",
];
const MINUTES = [
  0, 1, 119, 120, 359, 360, 419, 420, 659, 660, 719, 720, 899, 900, 1019, 1020, 1319, 1320, 1439,
];

describe("openNowSql", () => {
  it("agrees with hoursStatus at every day and many times", async () => {
    for (const raw of HOURS) {
      const hours = toPlaceHours(raw, "osm", "ODbL-1.0");
      expect(hours.week, raw).not.toBeNull();
      for (let day = 0; day < 7; day++) {
        for (const minute of MINUTES) {
          const expected =
            hoursStatus(hours.week!, { date: "2026-12-29", day, minute }, false).state === "open";
          expect(await openInSql(hours, { day, minute }), `${raw} on day ${day} at minute ${minute}`).toBe(
            expected,
          );
        }
      }
    }
  });

  it("is never open without hours we could read", async () => {
    const at = { day: 2, minute: 600 };
    expect(await openInSql(null, at)).toBe(false);
    expect(await openInSql({ source: "osm", raw: "sunrise-sunset", week: null }, at)).toBe(false);
    expect(await openInSql({ source: "osm", raw: "Mo-Fr 09:00-17:00" }, at)).toBe(false);
    expect(await openInSql({ week: "nonsense" }, at)).toBe(false);
  });
});
