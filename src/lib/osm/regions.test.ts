import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/config/regions";
import { buildOverpassQuery, OSM_REGIONS, overpassAreaFilter } from "./regions";

describe("OSM regions", () => {
  it("can import every live city", () => {
    for (const country of COUNTRIES) {
      for (const city of country.cities.filter((c) => c.live)) {
        const r = OSM_REGIONS[city.slug];
        expect(r, `${country.code}/${city.slug} is live but has no OSM region`).toBeDefined();
        expect(r.country).toBe(country.code);
        expect(r.citySlug).toBe(city.slug);
        expect(r.areas.length).toBeGreaterThan(0);
      }
    }
  });

  it("keys each region by its city slug", () => {
    for (const [key, r] of Object.entries(OSM_REGIONS)) expect(r.citySlug).toBe(key);
  });

  it("filters areas by ISO code or Wikidata id", () => {
    expect(overpassAreaFilter({ iso: "NZ-AUK" })).toBe('["ISO3166-2"="NZ-AUK"]');
    expect(overpassAreaFilter({ wikidata: "Q32159699" })).toBe('["wikidata"="Q32159699"]');
  });

  it("joins a city's areas into one set for the place and suburb queries", () => {
    const q = buildOverpassQuery(OSM_REGIONS.wellington);
    expect(q).toContain(
      '(area["wikidata"="Q47037646"]; area["wikidata"="Q32249141"]; area["wikidata"="Q49109787"]; area["wikidata"="Q94169870"];)->.r;',
    );
    expect(q.match(/\(area\.r\)/g)).toHaveLength(3);
  });
});
