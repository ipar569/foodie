/**
 * Seed a city from a cached OSM extract (see scripts/fetch-osm.ts).
 *
 *   npm run osm:fetch            # once, or to refresh
 *   npm run db:seed              # Auckland
 *   npm run db:seed -- wellington    # or christchurch
 *
 * Idempotent: re-running updates existing rows (places are keyed by a stable id
 * derived from their OSM id, so URLs don't change between runs). The first run for a city
 * is its baseline; places that appear in later runs count as new ("New openings").
 * See src/lib/osm/seed.ts.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/db";
import { getCountry } from "../src/config/regions";
import { normaliseAll, type OsmElement } from "../src/lib/osm/normalise";
import { OSM_REGIONS } from "../src/lib/osm/regions";
import { seedCity } from "../src/lib/osm/seed";

async function main() {
  const key = process.argv[2] ?? "auckland";
  const r = OSM_REGIONS[key];
  if (!r) throw new Error(`Unknown region "${key}"`);
  const c = getCountry(r.country);
  if (!c) throw new Error(`Country "${r.country}" missing from src/config/regions.ts`);

  const file = path.join("data", "osm", `${key}.json`);
  const raw = JSON.parse(await readFile(file, "utf8")) as { elements: OsmElement[]; osmBase?: string };
  const { places: osmPlaces, suburbs } = normaliseAll(raw.elements);
  console.log(
    `${file}: ${osmPlaces.length} places, ${suburbs.length} suburbs (OSM data as of ${raw.osmBase ?? "?"})`,
  );

  const d = db();
  try {
    const { newPlaces } = await seedCity(d, r, c, osmPlaces, suburbs);
    console.log(`  new since the last import: ${newPlaces}`);
  } finally {
    await d.$client.end();
  }
  console.log("Done.");
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
