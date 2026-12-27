/**
 * Fill gaps in a city's OSM catalogue from Foursquare OS Places (decision 4, M1-15).
 *
 *   npm run fsq:import -- wellington --sql     # print the DuckDB query that exports the city
 *   npm run fsq:import -- wellington           # import data/fsq/wellington.jsonl, print the report
 *   npm run fsq:import -- wellington --max-age-days 730
 *
 * OS Places is © Foursquare Labs, Apache License 2.0. It needs a free Places Portal account and
 * an access token (https://places.foursquare.com); the portal gives the DuckDB snippet that
 * connects to its Iceberg catalog. See docs/DATA_SOURCES.md. Seed the city from OSM first.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/db";
import { getCountry } from "../src/config/regions";
import { importFsqCity, type ImportReport } from "../src/lib/fsq/import";
import { exportSql, parseRows } from "../src/lib/fsq/export";
import { MAX_AGE_DAYS } from "../src/lib/fsq/normalise";
import { OSM_REGIONS, type OsmRegion } from "../src/lib/osm/regions";

const top = (o: Record<string, number>, n = 15) =>
  Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => `${k} (${v})`)
    .join(", ") || "none";

function print(r: OsmRegion, rep: ImportReport) {
  const skipped = Object.values(rep.skipped).reduce((a, b) => a + (b ?? 0), 0);
  console.log(`${r.cityName}: ${rep.rows} Foursquare rows`);
  console.log(`  matched to OSM places: ${rep.matched}`);
  console.log(`  added:                 ${rep.added}`);
  console.log(`  refreshed (ours):      ${rep.refreshed}`);
  console.log(`  closed (ours):         ${rep.closed}`);
  console.log(`  skipped:               ${skipped}  ${top(rep.skipped as Record<string, number>)}`);
  console.log(`  skipped as not food, by category: ${top(rep.skippedLevel2)}`);
  console.log(`  kept as restaurants without a mapping (check these): ${top(rep.unmappedLevel2)}`);
  if (rep.possibleDuplicates.length) {
    console.log(`  possible duplicates of OSM places (${rep.possibleDuplicates.length}), check by hand:`);
    for (const p of rep.possibleDuplicates.slice(0, 20))
      console.log(`    ${p.added} (${p.shortId}) ~ ${p.osm}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const key = args.find((a) => !a.startsWith("--")) ?? "auckland";
  const r = OSM_REGIONS[key];
  if (!r) throw new Error(`Unknown city "${key}". Known: ${Object.keys(OSM_REGIONS).join(", ")}`);
  const c = getCountry(r.country);
  if (!c) throw new Error(`Country "${r.country}" missing from src/config/regions.ts`);
  const file = path.join("data", "fsq", `${key}.jsonl`);

  if (args.includes("--sql")) {
    process.stdout.write(exportSql(r, file));
    return;
  }
  const ageArg = args.indexOf("--max-age-days");
  const maxAgeDays = ageArg >= 0 ? Number(args[ageArg + 1]) : MAX_AGE_DAYS;
  if (!Number.isInteger(maxAgeDays) || maxAgeDays < 1)
    throw new Error("--max-age-days needs a whole number of days");

  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    throw new Error(`No ${file}. Export it first: npm run fsq:import -- ${key} --sql`);
  }
  const rows = parseRows(raw);
  const d = db();
  try {
    print(r, await importFsqCity(d, r, c, rows, { maxAgeDays }));
  } finally {
    await d.$client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
