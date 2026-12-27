import { describe, expect, it } from "vitest";
import { OSM_REGIONS } from "@/lib/osm/regions";
import { exportSql, parseRows } from "./export";

describe("exportSql", () => {
  it("selects the columns the import reads, inside the city's box, keeping closed places", () => {
    const sql = exportSql(OSM_REGIONS.christchurch, "data\\fsq\\christchurch.jsonl");
    expect(sql).toContain("SELECT fsq_place_id, name, latitude, longitude,");
    expect(sql).toContain("unresolved_flags");
    expect(sql).toContain("country = 'NZ'");
    expect(sql).toContain("longitude BETWEEN 172.3 AND 173.15");
    expect(sql).toContain("latitude BETWEEN -43.95 AND -43.35");
    expect(sql).not.toContain("date_closed IS NULL");
    expect(sql).toContain("TO 'data/fsq/christchurch.jsonl' (FORMAT json)");
  });
});

describe("parseRows", () => {
  it("reads JSON lines and JSON arrays", () => {
    const a = { fsq_place_id: "a", name: "A", latitude: 1, longitude: 2 };
    const b = { fsq_place_id: "b", name: "B", latitude: 3, longitude: 4 };
    expect(parseRows(`${JSON.stringify(a)}\r\n${JSON.stringify(b)}\n`)).toEqual([a, b]);
    expect(parseRows(JSON.stringify([a, b]))).toEqual([a, b]);
    expect(parseRows("  \n")).toEqual([]);
  });
});
