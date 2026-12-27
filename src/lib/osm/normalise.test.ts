import { describe, expect, it } from "vitest";
import { normaliseAll, normalisePlace, normaliseSuburb, shortIdFor, slugify } from "./normalise";

describe("slugify", () => {
  it("strips macrons and punctuation", () => {
    expect(slugify("Ōtāhuhu")).toBe("otahuhu");
    expect(slugify("Bob's Fish & Chips!")).toBe("bobs-fish-and-chips");
  });
});

describe("shortIdFor", () => {
  it("is stable and 8 chars", () => {
    expect(shortIdFor("osm:node/1")).toBe(shortIdFor("osm:node/1"));
    expect(shortIdFor("osm:node/1")).toHaveLength(8);
    expect(shortIdFor("osm:node/1")).not.toBe(shortIdFor("osm:node/2"));
  });
});

describe("normalisePlace", () => {
  it("maps venue type, cuisines, dishes and diet features", () => {
    const p = normalisePlace({
      type: "node",
      id: 42,
      lat: -36.85,
      lon: 174.76,
      tags: {
        name: "Ramen Takara",
        amenity: "restaurant",
        cuisine: "ramen;japanese",
        "diet:vegan": "yes",
        "addr:housenumber": "12",
        "addr:street": "Queen Street",
        "addr:suburb": "Auckland Central",
        start_date: "2024-03",
      },
    })!;
    expect(p.osmId).toBe("node/42");
    expect(p.slug).toBe("ramen-takara");
    expect(p.address).toBe("12 Queen Street, Auckland Central");
    expect(p.openedOn).toBe("2024-03-01");
    expect(p.dishes.map((d) => d.slug)).toEqual(["ramen"]);
    const cats = p.categories.map((c) => `${c.kind}:${c.slug}`);
    expect(cats).toContain("venue_type:restaurant");
    expect(cats).toContain("cuisine:japanese");
    expect(cats).toContain("feature:vegan-friendly");
    // "japanese" from ramen and from the cuisine tag is de-duplicated
    expect(cats.filter((c) => c === "cuisine:japanese")).toHaveLength(1);
  });

  it("uses the centre of ways", () => {
    const p = normalisePlace({ type: "way", id: 7, center: { lat: -36.9, lon: 174.8 }, tags: { name: "X", amenity: "cafe" } });
    expect(p).toMatchObject({ osmId: "way/7", lat: -36.9, lon: 174.8 });
  });

  it("skips unnamed and non-food elements", () => {
    expect(normalisePlace({ type: "node", id: 1, lat: 0, lon: 0, tags: { amenity: "cafe" } })).toBeNull();
    expect(normalisePlace({ type: "node", id: 2, lat: 0, lon: 0, tags: { name: "Bank", amenity: "bank" } })).toBeNull();
  });
});

describe("normaliseAll", () => {
  it("keeps the highest-rank suburb when names clash", () => {
    const { suburbs } = normaliseAll([
      { type: "node", id: 1, lat: 1, lon: 1, tags: { name: "Ponsonby", place: "village" } },
      { type: "node", id: 2, lat: 2, lon: 2, tags: { name: "Ponsonby", place: "suburb" } },
    ]);
    expect(suburbs).toHaveLength(1);
    expect(suburbs[0]).toMatchObject({ lat: 2, rank: 4 });
  });
});

describe("normaliseSuburb", () => {
  const suburb = (name: string) =>
    normaliseSuburb({ type: "node", id: 1, lat: -36.85, lon: 174.76, tags: { place: "suburb", name } });

  it("slugs the name", () => {
    expect(suburb("Mt Eden")).toMatchObject({ slug: "mt-eden", name: "Mt Eden" });
  });

  it("keeps words the city URLs use out of suburb slugs", () => {
    expect(suburb("New")?.slug).toBe("new-suburb");
    expect(suburb("Lists")?.slug).toBe("lists-suburb");
    expect(suburb("Dish")?.slug).toBe("dish-suburb");
    expect(suburb("New Lynn")?.slug).toBe("new-lynn");
  });
});
