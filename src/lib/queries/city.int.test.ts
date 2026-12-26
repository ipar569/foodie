import { describe, expect, it } from "vitest";
import { getCityOverview, listCityPlaces } from "./city";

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
    });
  });
});
