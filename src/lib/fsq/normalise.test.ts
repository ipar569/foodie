import { describe, expect, it } from "vitest";
import { leafValue, normaliseFsq, unmappedLevel2, type Bbox, type FsqRow } from "./normalise";

const bbox: Bbox = [174.6, -41.4, 175.3, -40.95];
const today = new Date("2026-12-27T00:00:00Z");
const opts = { country: "nz", bbox, today };

const row = (over: Partial<FsqRow> = {}): FsqRow => ({
  fsq_place_id: "4b0588f4f964a520a5d922e3",
  name: "Kōura Kitchen",
  latitude: "-41.2865",
  longitude: 174.7762,
  address: "12 Cuba St",
  locality: "Wellington",
  country: "NZ",
  date_refreshed: "2026-10-01",
  date_closed: null,
  tel: "+64 4 123 4567",
  website: "https://koura.example.nz",
  fsq_category_labels: ["Dining and Drinking > Restaurant > Japanese Restaurant"],
  unresolved_flags: [],
  ...over,
});

const place = (r: FsqRow) => {
  const res = normaliseFsq(r, opts);
  if (!("place" in res)) throw new Error(`skipped: ${res.skip}`);
  return res.place;
};
const slugs = (r: FsqRow) =>
  place(r)
    .categories.map((c) => `${c.kind}:${c.slug}`)
    .sort();

describe("normaliseFsq", () => {
  it("turns a row into a place with a stable short id, address and contact details", () => {
    const p = place(row());
    expect(p).toMatchObject({
      fsqId: "4b0588f4f964a520a5d922e3",
      slug: "koura-kitchen",
      name: "Kōura Kitchen",
      lon: 174.7762,
      lat: -41.2865,
      address: "12 Cuba St, Wellington",
      phone: "+64 4 123 4567",
      website: "https://koura.example.nz",
    });
    expect(p.shortId).toHaveLength(8);
    expect(place(row()).shortId).toBe(p.shortId);
    expect(place(row({ fsq_place_id: "other" })).shortId).not.toBe(p.shortId);
  });

  it("maps categories the way the OSM import does", () => {
    expect(slugs(row())).toEqual(["cuisine:japanese", "venue_type:restaurant"]);
    expect(slugs(row({ fsq_category_labels: ["Dining and Drinking > Restaurant > Pizzeria"] }))).toEqual([
      "venue_type:restaurant",
    ]);
    expect(
      place(row({ fsq_category_labels: ["Dining and Drinking > Restaurant > Pizzeria"] })).dishes,
    ).toEqual([{ slug: "pizza", name: "Pizza" }]);
    expect(
      slugs(row({ fsq_category_labels: ["Dining and Drinking > Restaurant > Ramen Restaurant"] })),
    ).toEqual(["cuisine:japanese", "venue_type:restaurant"]);
    expect(
      slugs(
        row({ fsq_category_labels: ["Dining and Drinking > Cafe, Coffee, and Tea House > Coffee Shop"] }),
      ),
    ).toEqual(["venue_type:cafe"]);
    expect(slugs(row({ fsq_category_labels: ["Dining and Drinking > Bakery"] }))).toEqual([
      "venue_type:bakery",
    ]);
    expect(
      slugs(row({ fsq_category_labels: ["Dining and Drinking > Restaurant > Fast Food Restaurant"] })),
    ).toEqual(["venue_type:takeaway"]);
    expect(
      slugs(row({ fsq_category_labels: ["Dining and Drinking > Dessert Shop > Ice Cream Parlor"] })),
    ).toEqual(["venue_type:ice-cream-and-gelato"]);
  });

  it("drops leaf categories it has no mapping for instead of inventing cuisines", () => {
    expect(slugs(row({ fsq_category_labels: ["Dining and Drinking > Restaurant > Gastropub"] }))).toEqual([
      "venue_type:restaurant",
    ]);
  });

  it("uses every food label, and the first one for the venue type", () => {
    const labels = [
      "Dining and Drinking > Cafe, Coffee, and Tea House > Coffee Shop",
      "Dining and Drinking > Restaurant > Vietnamese Restaurant",
      "Retail > Gift Store",
    ];
    expect(slugs(row({ fsq_category_labels: labels }))).toEqual(["cuisine:vietnamese", "venue_type:cafe"]);
  });

  it("skips places that are closed, flagged, stale, outside the area or not about food", () => {
    const skip = (over: Partial<FsqRow>) => {
      const res = normaliseFsq(row(over), opts);
      return "skip" in res ? res.skip : null;
    };
    expect(skip({})).toBeNull();
    expect(skip({ name: " " })).toBe("no_name_or_location");
    expect(skip({ latitude: null })).toBe("no_name_or_location");
    expect(skip({ date_closed: "2025-03-01" })).toBe("closed");
    expect(skip({ unresolved_flags: ["doesnt_exist"] })).toBe("flagged");
    expect(skip({ unresolved_flags: ["closed"] })).toBe("flagged");
    expect(skip({ date_refreshed: "2025-12-26" })).toBe("stale"); // 366 days
    expect(skip({ date_refreshed: "2025-12-27" })).toBeNull(); // exactly a year
    expect(skip({ date_refreshed: null })).toBe("stale");
    expect(skip({ latitude: -36.85, longitude: 174.76 })).toBe("outside_area"); // Auckland
    expect(skip({ country: "AU" })).toBe("outside_area");
    expect(skip({ fsq_category_labels: ["Dining and Drinking > Bar > Cocktail Bar"] })).toBe("not_food");
    expect(skip({ fsq_category_labels: ["Retail > Supermarket"] })).toBe("not_food");
    expect(skip({ fsq_category_labels: null })).toBe("not_food");
  });

  it("says which second-level category a skipped or unmapped row had", () => {
    expect(normaliseFsq(row({ fsq_category_labels: ["Dining and Drinking > Bar > Pub"] }), opts)).toEqual({
      skip: "not_food",
      level2: "Bar",
    });
    expect(unmappedLevel2(row({ fsq_category_labels: ["Dining and Drinking > Cafeteria"] }))).toBe(
      "Cafeteria",
    );
    expect(unmappedLevel2(row())).toBeNull();
  });
});

describe("leafValue", () => {
  it("reads the cuisine or dish off a leaf category name", () => {
    expect(leafValue("Japanese Restaurant")).toBe("japanese");
    expect(leafValue("Middle Eastern Restaurant")).toBe("middle_eastern");
    expect(leafValue("Fish and Chips Shop")).toBe("fish_and_chips");
    expect(leafValue("Burger Joint")).toBe("burger");
    expect(leafValue("Bubble Tea Shop")).toBe("bubble_tea");
    expect(leafValue("Pizzeria")).toBe("pizza");
    expect(leafValue("Steakhouse")).toBe("steak_house");
  });
});
