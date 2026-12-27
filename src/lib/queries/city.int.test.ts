import { describe, expect, it } from "vitest";
import { getBrowseName, getCityOverview, getSearchFacets, listCityPlaces } from "./city";

// Data: test/integration/fixture.ts
describe("listCityPlaces", () => {
  it("lists open places in the city, by score, then editorial rank, then completeness, then name", async () => {
    const { rows, total } = await listCityPlaces("nz", "auckland", {});
    // Aardvark Eats has no score and no details, but it is an editorial pick.
    expect(rows.map((r) => r.name)).toEqual(["Ramen Ya", "Pizza Place", "Aardvark Eats", "Corner Cafe"]);
    expect(total).toBe(4);
  });

  it("returns each place's suburb, score, coordinates, cuisines, venue types and dishes", async () => {
    const { rows } = await listCityPlaces("nz", "auckland", {});
    expect(rows[0]).toEqual({
      shortId: "ramenya",
      slug: "ramenya",
      name: "Ramen Ya",
      suburb: "Ponsonby",
      score: 4.5,
      lng: 174.76,
      lat: -36.85,
      cuisines: ["Japanese"],
      venueTypes: [],
      dishes: ["Ramen"],
    });
    expect(rows.find((r) => r.name === "Corner Cafe")).toMatchObject({
      suburb: null,
      score: null,
      cuisines: [],
      venueTypes: ["Cafe"],
      dishes: [],
    });
  });

  it("filters by cuisine without leaking closed places or other cities", async () => {
    const { rows, total } = await listCityPlaces("nz", "auckland", { cuisine: "japanese" });
    expect(rows.map((r) => r.name)).toEqual(["Ramen Ya"]);
    expect(total).toBe(1);
  });

  it("filters by dish", async () => {
    const { rows } = await listCityPlaces("nz", "auckland", { dish: "pizza" });
    expect(rows.map((r) => r.name)).toEqual(["Pizza Place"]);
  });

  it("filters by suburb", async () => {
    const { rows, total } = await listCityPlaces("nz", "auckland", { suburb: "mt-eden" });
    expect(rows.map((r) => r.name)).toEqual(["Pizza Place"]);
    expect(total).toBe(1);
    expect(await listCityPlaces("nz", "auckland", { suburb: "mangere" })).toEqual({ rows: [], total: 0 });
  });

  it("combines filters", async () => {
    const { rows } = await listCityPlaces("nz", "auckland", { cuisine: "italian", dish: "ramen" });
    expect(rows).toEqual([]);
  });

  it("returns nothing for an unknown city", async () => {
    expect(await listCityPlaces("nz", "nowhere", {})).toEqual({ rows: [], total: 0 });
  });
});

describe("getCityOverview", () => {
  it("counts open places and their cuisine and dish facets for the city", async () => {
    expect(await getCityOverview("nz", "auckland")).toEqual({
      total: 4,
      cuisines: [
        { slug: "italian", name: "Italian", count: 1 },
        { slug: "japanese", name: "Japanese", count: 1 },
      ],
      dishes: [
        { slug: "pizza", name: "Pizza", count: 1 },
        { slug: "ramen", name: "Ramen", count: 1 },
      ],
      // Māngere has no places: no facet.
      suburbs: [
        { slug: "mt-eden", name: "Mt Eden", count: 1 },
        { slug: "ponsonby", name: "Ponsonby", count: 1 },
      ],
    });
  });
});

describe("getSearchFacets", () => {
  it("lists every cuisine, dish and suburb with an open place in the city, by name", async () => {
    expect(await getSearchFacets("nz", "auckland")).toEqual({
      cuisines: [
        { slug: "italian", name: "Italian", count: 1 },
        { slug: "japanese", name: "Japanese", count: 1 },
      ],
      dishes: [
        { slug: "pizza", name: "Pizza", count: 1 },
        { slug: "ramen", name: "Ramen", count: 1 },
      ],
      suburbs: [
        { slug: "mt-eden", name: "Mt Eden", count: 1 },
        { slug: "ponsonby", name: "Ponsonby", count: 1 },
      ],
    });
  });

  it("leaves out other cities and closed places", async () => {
    // Wellington Ramen is open and Japanese; Closed Sushi (Auckland) is closed.
    expect(await getSearchFacets("nz", "wellington")).toEqual({
      cuisines: [{ slug: "japanese", name: "Japanese", count: 1 }],
      dishes: [{ slug: "ramen", name: "Ramen", count: 1 }],
      suburbs: [],
    });
  });
});

describe("getBrowseName", () => {
  it("names a suburb of the city, a cuisine or a dish", async () => {
    expect(await getBrowseName("suburb", "nz", "auckland", "mangere")).toBe("Māngere");
    expect(await getBrowseName("cuisine", "nz", "auckland", "japanese")).toBe("Japanese");
    expect(await getBrowseName("dish", "nz", "auckland", "ramen")).toBe("Ramen");
  });

  it("returns null for unknown slugs, other cities' suburbs and non-cuisine categories", async () => {
    expect(await getBrowseName("suburb", "nz", "auckland", "nowhere")).toBeNull();
    expect(await getBrowseName("suburb", "nz", "wellington", "ponsonby")).toBeNull();
    expect(await getBrowseName("cuisine", "nz", "auckland", "cafe")).toBeNull();
    expect(await getBrowseName("dish", "nz", "auckland", "japanese")).toBeNull();
  });
});
