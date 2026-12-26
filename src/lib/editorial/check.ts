/**
 * Checks editorial lists against a seeded database: every listed place must exist, be open
 * and sit in the list's city. CI has no seeded catalogue, so this runs where one exists:
 * `npm run lists:check` locally and after a catalogue refresh, and inside `npm run
 * scores:compute`, which reports (and skips) any pick it can't find.
 */
import { eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { cities, places } from "@/db/schema";
import type { EditorialList } from ".";

export type ListCheck = {
  /** Picks that would be wrong to show: missing, closed or in another city. */
  errors: string[];
  /** Worth a look but not wrong, e.g. the place has been renamed since the list was written. */
  warnings: string[];
  /** The lists with only the picks that passed, and those places' database ids by short id. */
  valid: EditorialList[];
  placeIds: Map<string, string>;
};

export async function checkListsAgainstDb(d: Db, lists: EditorialList[]): Promise<ListCheck> {
  const ids = [...new Set(lists.flatMap((l) => l.places.map((p) => p.id)))];
  const rows = ids.length
    ? await d
        .select({
          id: places.id,
          shortId: places.shortId,
          name: places.name,
          status: places.status,
          country: cities.countryCode,
          city: cities.slug,
        })
        .from(places)
        .leftJoin(cities, eq(cities.id, places.cityId))
        .where(inArray(places.shortId, ids))
    : [];
  const byId = new Map(rows.map((r) => [r.shortId, r]));

  const errors: string[] = [];
  const warnings: string[] = [];
  const valid: EditorialList[] = [];
  const placeIds = new Map<string, string>();
  for (const list of lists) {
    const ok: EditorialList["places"] = [];
    for (const p of list.places) {
      const where = `${list.slug}: ${p.id} (${p.name})`;
      const row = byId.get(p.id);
      if (!row) errors.push(`${where} is not in the database`);
      else if (row.country !== list.country || row.city !== list.city)
        errors.push(
          `${where} is in ${row.country ?? "?"}/${row.city ?? "?"}, not ${list.country}/${list.city}`,
        );
      else if (row.status !== "open") errors.push(`${where} is ${row.status.replace("_", " ")}`);
      else {
        if (row.name !== p.name) warnings.push(`${where} is now called "${row.name}"`);
        ok.push(p);
        placeIds.set(p.id, row.id);
      }
    }
    valid.push({ ...list, places: ok });
  }
  return { errors, warnings, valid, placeIds };
}
