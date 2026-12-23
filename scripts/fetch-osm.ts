/**
 * Fetch food places and suburbs for a region from OpenStreetMap (Overpass API).
 *
 *   npm run osm:fetch            # Auckland (NZ-AUK) -> data/osm/auckland.json
 *
 * OSM data is © OpenStreetMap contributors, licensed under ODbL. We may store and
 * derive from it, with attribution. See docs/DATA_SOURCES.md.
 * Please be gentle with the public Overpass server: this is a one-off/occasional job.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { OSM_REGIONS, type OsmRegion } from "../src/lib/osm/regions";

const ENDPOINTS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
    ];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Try each endpoint, retrying busy servers (429/502/503/504) with exponential backoff. */
async function overpass(query: string): Promise<Response> {
  let wait = 5_000;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const endpoint = ENDPOINTS[(attempt - 1) % ENDPOINTS.length];
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "foodie-seed/0.1" },
        body: new URLSearchParams({ data: query }),
      });
      if (res.ok) return res;
      if (![429, 502, 503, 504].includes(res.status)) {
        throw new Error(`Overpass ${res.status} from ${endpoint}: ${(await res.text()).slice(0, 300)}`);
      }
      console.warn(`  ${new URL(endpoint).host} busy (${res.status}); retrying in ${wait / 1000}s…`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("Overpass ")) throw e;
      console.warn(`  ${new URL(endpoint).host} failed (${(e as Error).message}); retrying in ${wait / 1000}s…`);
    }
    await sleep(wait);
    wait *= 2;
  }
  throw new Error("All Overpass endpoints busy. Try again later, or set OVERPASS_URL to another instance.");
}

function buildQuery(r: OsmRegion) {
  return `
[out:json][timeout:180];
area["ISO3166-2"="${r.iso}"]->.r;
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"]["name"](area.r);
  nwr["shop"~"^(bakery)$"]["name"](area.r);
);
out center tags;
node["place"~"^(suburb|quarter|town|village)$"]["name"](area.r);
out;
`;
}

async function main() {
  const key = process.argv[2] ?? "auckland";
  const region = OSM_REGIONS[key];
  if (!region) throw new Error(`Unknown region "${key}". Known: ${Object.keys(OSM_REGIONS).join(", ")}`);

  console.log(`Querying Overpass for ${region.name} (${region.iso})…`);
  const res = await overpass(buildQuery(region));
  const json = (await res.json()) as { elements: unknown[]; osm3s?: { timestamp_osm_base?: string } };

  const out = path.join("data", "osm", `${key}.json`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(
    out,
    JSON.stringify({ region: key, fetchedAt: new Date().toISOString(), osmBase: json.osm3s?.timestamp_osm_base, elements: json.elements }),
  );
  console.log(`Saved ${json.elements.length} elements to ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
