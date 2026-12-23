/** OSM areas we know how to import, keyed by city slug. */
export interface OsmRegion {
  name: string;
  /** ISO 3166-2 code of the OSM admin area to query. */
  iso: string;
  country: string;
  regionSlug: string;
  regionName: string;
  citySlug: string;
  cityName: string;
  centre: { lon: number; lat: number };
}

export const OSM_REGIONS: Record<string, OsmRegion> = {
  auckland: {
    name: "Auckland",
    iso: "NZ-AUK",
    country: "nz",
    regionSlug: "auckland",
    regionName: "Auckland",
    citySlug: "auckland",
    cityName: "Auckland",
    centre: { lon: 174.7633, lat: -36.8485 },
  },
};
