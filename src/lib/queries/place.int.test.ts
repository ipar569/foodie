import { describe, expect, it } from "vitest";
import { getNearbyPlaces, getPlace } from "./place";

describe("getPlace", () => {
  it("returns a place with its city, suburb, score, cuisines and dishes", async () => {
    expect(await getPlace("ramenya")).toEqual({
      shortId: "ramenya",
      slug: "ramenya",
      name: "Ramen Ya",
      status: "open",
      countryCode: "nz",
      city: { slug: "auckland", name: "Auckland" },
      suburb: { slug: "ponsonby", name: "Ponsonby" },
      address: "1 Ponsonby Rd",
      phone: null,
      website: "https://ramen.example",
      priceLevel: null,
      lng: 174.76,
      lat: -36.85,
      hours: null,
      score: 4.5,
      reviewCount: 10,
      cuisines: [{ slug: "japanese", name: "Japanese" }],
      venueTypes: [],
      dishes: [{ slug: "ramen", name: "Ramen" }],
    });
  });

  it("reads stored hours and venue types; no score means zero reviews", async () => {
    const place = await getPlace("cornercf");
    expect(place).toMatchObject({
      suburb: null,
      score: null,
      reviewCount: 0,
      venueTypes: [{ slug: "cafe", name: "Cafe" }],
      cuisines: [],
      dishes: [],
    });
    expect(place?.hours).toMatchObject({ source: "osm", licence: "ODbL-1.0", raw: "Mo-Fr 07:00-15:00" });
    expect(place?.hours?.week?.[0]).toEqual([{ from: 420, to: 900 }]);
  });

  it("returns closed places, so their pages can say so", async () => {
    expect(await getPlace("closedsu")).toMatchObject({ name: "Closed Sushi", status: "closed" });
  });

  it("returns null for an unknown short id", async () => {
    expect(await getPlace("nope1234")).toBeNull();
  });
});

describe("getNearbyPlaces", () => {
  it("lists open places within 2 km, nearest first, without the place itself", async () => {
    const nearby = await getNearbyPlaces("ramenya");
    expect(nearby.map((n) => n.name)).toEqual(["Corner Cafe", "Pizza Place"]);
    expect(nearby[0]).toEqual({
      shortId: "cornercf",
      slug: "cornercf",
      name: "Corner Cafe",
      suburb: null,
      score: null,
      distance: 0,
    });
    expect(nearby[1].distance).toBeGreaterThan(800);
    expect(nearby[1].distance).toBeLessThan(1000);
  });

  it("returns nothing for an unknown place", async () => {
    expect(await getNearbyPlaces("nope1234")).toEqual([]);
  });
});
