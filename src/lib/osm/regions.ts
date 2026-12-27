/**
 * OSM areas we know how to import, keyed by city slug.
 *
 * A city is one or more OSM admin areas. Auckland is a whole region (ISO 3166-2 `NZ-AUK`);
 * Wellington and Christchurch are city councils inside larger regions, so they are named by
 * the Wikidata id on their OSM boundary, which stays put when a boundary is renamed or redrawn.
 */
export type OsmArea = { iso: string } | { wikidata: string };

export interface OsmRegion {
  name: string;
  /** The OSM admin areas that make up the city; places in any of them belong to it. */
  areas: OsmArea[];
  country: string;
  regionSlug: string;
  regionName: string;
  citySlug: string;
  cityName: string;
  centre: { lon: number; lat: number };
  /**
   * `[minLon, minLat, maxLon, maxLat]` around the city: a coarse first cut for sources that have no
   * admin areas (Foursquare). Places must also be within reach of one of the city's suburbs.
   */
  bbox: [number, number, number, number];
}

export const OSM_REGIONS: Record<string, OsmRegion> = {
  auckland: {
    name: "Auckland",
    areas: [{ iso: "NZ-AUK" }],
    country: "nz",
    regionSlug: "auckland",
    regionName: "Auckland",
    citySlug: "auckland",
    cityName: "Auckland",
    centre: { lon: 174.7633, lat: -36.8485 },
    bbox: [174.1, -37.45, 175.6, -35.85],
  },
  wellington: {
    // The four city councils of the Wellington urban area. Kāpiti and the Wairarapa are left
    // out: they are towns of their own, an hour or more away.
    name: "Wellington",
    areas: [
      { wikidata: "Q47037646" }, // Wellington City
      { wikidata: "Q32249141" }, // Lower Hutt City
      { wikidata: "Q49109787" }, // Upper Hutt City
      { wikidata: "Q94169870" }, // Porirua City
    ],
    country: "nz",
    regionSlug: "wellington",
    regionName: "Wellington",
    citySlug: "wellington",
    cityName: "Wellington",
    centre: { lon: 174.7762, lat: -41.2865 },
    bbox: [174.6, -41.4, 175.3, -40.95],
  },
  christchurch: {
    name: "Christchurch",
    areas: [{ wikidata: "Q32159699" }], // Christchurch City (includes Banks Peninsula)
    country: "nz",
    regionSlug: "canterbury",
    regionName: "Canterbury",
    citySlug: "christchurch",
    cityName: "Christchurch",
    centre: { lon: 172.6362, lat: -43.5321 },
    bbox: [172.3, -43.95, 173.15, -43.35],
  },
};

/** The Overpass tag filter for one area, e.g. `["ISO3166-2"="NZ-AUK"]`. */
export function overpassAreaFilter(a: OsmArea): string {
  return "iso" in a ? `["ISO3166-2"="${a.iso}"]` : `["wikidata"="${a.wikidata}"]`;
}

/**
 * The Overpass query for a city's food places and suburb points. Several areas are joined
 * into one set, so a place on a council boundary comes back once.
 */
export function buildOverpassQuery(r: OsmRegion): string {
  const areas = r.areas.map((a) => `area${overpassAreaFilter(a)};`).join(" ");
  return `
[out:json][timeout:180];
(${areas})->.r;
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"]["name"](area.r);
  nwr["shop"~"^(bakery)$"]["name"](area.r);
);
out center tags;
node["place"~"^(suburb|quarter|town|village)$"]["name"](area.r);
out;
`;
}
