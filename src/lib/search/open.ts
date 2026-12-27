/**
 * "Open now" as a SQL condition on `place.hours`, so the search page can filter and still page
 * in the database. It must agree with hoursStatus() in src/lib/hours/status.ts, which the place
 * page uses; open.int.test.ts checks the two give the same answer.
 *
 * Open means: a span of yesterday runs past midnight to after now, or a span of today has
 * started and has not ended (no closing time counts as open). Places whose hours we couldn't
 * parse (`week` is null) never match. Public holidays are the caller's business: we never
 * guess on those, so the search page drops the filter on a holiday.
 */
import { sql, type SQL } from "drizzle-orm";
import type { LocalTime } from "@/lib/hours";

const DAY = 1440;

/** The local time to test: `day` 0 = Monday ... 6 = Sunday, `minute` from local midnight. */
export type OpenAt = Pick<LocalTime, "day" | "minute">;

export function isOpenAt(at: unknown): at is OpenAt {
  const a = at as OpenAt | null;
  return (
    !!a &&
    Number.isInteger(a.day) &&
    a.day >= 0 &&
    a.day <= 6 &&
    Number.isInteger(a.minute) &&
    a.minute >= 0 &&
    a.minute < DAY
  );
}

/** One day's spans as a JSON array: `[]` when the day is missing or not an array. */
const spans = (hours: SQL, day: number) => sql`(case
  when jsonb_typeof(${hours} -> 'week' -> ${day}::int) = 'array' then ${hours} -> 'week' -> ${day}::int
  else '[]'::jsonb end)`;

/** True when `hours` (a PlaceHours jsonb) says the place is open at `at`. */
export function openNowSql(hours: SQL, at: OpenAt): SQL {
  if (!isOpenAt(at)) throw new Error(`Not a local time: ${JSON.stringify(at)}`);
  const yesterday = (at.day + 6) % 7;
  const m = sql`${at.minute}::int`;
  const hasTo = sql`jsonb_typeof(s -> 'to') = 'number'`;
  return sql`(exists (
      select 1 from jsonb_array_elements(${spans(hours, yesterday)}) s
      where ${hasTo} and (s ->> 'to')::int > ${DAY} and ${m} + ${DAY} < (s ->> 'to')::int
    ) or exists (
      select 1 from jsonb_array_elements(${spans(hours, at.day)}) s
      where (s ->> 'from')::int <= ${m} and (not coalesce(${hasTo}, false) or ${m} < (s ->> 'to')::int)
    ))`;
}
