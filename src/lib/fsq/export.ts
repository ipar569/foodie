/** The DuckDB export query for a city, and reading its output. Used by scripts/import-fsq.ts. */
import type { OsmRegion } from "@/lib/osm/regions";
import type { FsqRow } from "./normalise";

const COLUMNS =
  "fsq_place_id, name, latitude, longitude, address, locality, country, date_refreshed, date_closed, tel, website, fsq_category_labels, unresolved_flags";

export function exportSql(r: OsmRegion, file: string): string {
  const [minLon, minLat, maxLon, maxLat] = r.bbox;
  return `-- Foursquare OS Places export for ${r.cityName}, read by: npm run fsq:import -- ${r.citySlug}
-- 1. In DuckDB, run the connection snippet from the Places Portal (it uses your access token).
-- 2. Replace <places table> with the places table that snippet names, then run this.
-- Closed places are kept on purpose: the import closes places it added earlier.
COPY (
  SELECT ${COLUMNS}
  FROM <places table>
  WHERE country = '${r.country.toUpperCase()}'
    AND longitude BETWEEN ${minLon} AND ${maxLon}
    AND latitude BETWEEN ${minLat} AND ${maxLat}
    AND array_to_string(fsq_category_labels, '|') LIKE '%Dining and Drinking%'
) TO '${file.replaceAll("\\", "/")}' (FORMAT json);
`;
}

/** JSON lines, as DuckDB's `FORMAT json` writes them, or one JSON array. */
export function parseRows(raw: string): FsqRow[] {
  const s = raw.trim();
  if (!s) return [];
  if (s.startsWith("[")) return JSON.parse(s) as FsqRow[];
  return s
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as FsqRow);
}
