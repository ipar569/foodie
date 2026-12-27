import { describe, expect, it } from "vitest";
import { DEFAULT_HOME_WIDGETS, HOME_WIDGETS, WIDGET_IDS } from "@/config/home";
import { homeCity, homeHref, homeWidgets, liveCities, nearestCity, rotatingPick } from "./home";

const auckland = { country: "nz", city: "auckland", name: "Auckland" };

describe("homeCity", () => {
  it("reads a live city from the query string", () => {
    expect(homeCity({ country: "NZ", city: "Wellington" })).toEqual({
      country: "nz",
      city: "wellington",
      name: "Wellington",
    });
  });

  it("falls back to the default city when missing, unknown or not live", () => {
    expect(homeCity({})).toEqual(auckland);
    expect(homeCity({ country: "nz", city: "atlantis" })).toEqual(auckland);
    expect(homeCity({ country: "nz", city: "dunedin" })).toEqual(auckland);
    expect(homeCity({ city: "wellington" })).toEqual(auckland);
    expect(homeCity({ country: ["nz"], city: ["christchurch", "wellington"] })).toMatchObject({
      city: "christchurch",
    });
  });
});

describe("nearestCity", () => {
  it("picks the live city nearest the visitor", () => {
    expect(nearestCity({ lat: -41.21, lon: 174.9 })?.city).toBe("wellington"); // Lower Hutt
    expect(nearestCity({ lat: -43.6, lon: 172.7 })?.city).toBe("christchurch");
    expect(nearestCity({ lat: -36.9, lon: 174.8 })?.city).toBe("auckland");
  });

  it("picks none when every live city is too far", () => {
    expect(nearestCity({ lat: -45.87, lon: 170.5 })).toBeNull(); // Dunedin, not live
    expect(nearestCity({ lat: 51.5, lon: -0.12 })).toBeNull();
    expect(nearestCity({ lat: Number.NaN, lon: 174.8 })).toBeNull();
  });
});

describe("homeWidgets", () => {
  it("follows the city's order in the config", () => {
    const config = { "nz/auckland": ["new-openings", "top-places"] };
    expect(homeWidgets(auckland, config)).toEqual(["new-openings", "top-places"]);
    expect(homeWidgets(auckland, { "nz/auckland": ["top-places", "new-openings"] })).toEqual([
      "top-places",
      "new-openings",
    ]);
  });

  it("uses the default for cities not in the config, and drops unknown ids and repeats", () => {
    expect(homeWidgets({ country: "nz", city: "hamilton" }, {})).toEqual(DEFAULT_HOME_WIDGETS);
    expect(homeWidgets(auckland, { "nz/auckland": ["top-places", "mystery", "top-places"] })).toEqual([
      "top-places",
    ]);
  });

  it("has only known widgets for every live city", () => {
    for (const c of liveCities()) {
      const ids = HOME_WIDGETS[`${c.country}/${c.city}`] ?? DEFAULT_HOME_WIDGETS;
      for (const id of ids) expect(WIDGET_IDS).toContain(id);
    }
  });
});

describe("homeHref", () => {
  it("links to the home page for a city", () => {
    expect(homeHref({ country: "nz", city: "wellington" })).toBe("/?country=nz&city=wellington");
  });
});

describe("rotatingPick", () => {
  const dishes = ["ramen", "pizza", "dumplings"];

  it("picks the same item all day and the next one the day after, wrapping round", () => {
    const today = rotatingPick(dishes, "2026-12-27");
    const i = dishes.indexOf(today!);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(rotatingPick(dishes, "2026-12-27")).toBe(today);
    expect(rotatingPick(dishes, "2026-12-28")).toBe(dishes[(i + 1) % 3]);
    expect(rotatingPick(dishes, "2026-12-29")).toBe(dishes[(i + 2) % 3]);
    expect(rotatingPick(dishes, "2026-12-30")).toBe(today);
    // Across a year end.
    expect(rotatingPick(dishes, "2027-01-01")).toBe(dishes[(i + 5) % 3]);
  });

  it("works for dates before 1970 and a single item", () => {
    expect(dishes).toContain(rotatingPick(dishes, "1969-12-31"));
    expect(rotatingPick(["ramen"], "2026-12-27")).toBe("ramen");
  });

  it("gives null for no items or a bad date", () => {
    expect(rotatingPick([], "2026-12-27")).toBeNull();
    expect(rotatingPick(dishes, "27/12/2026")).toBeNull();
    expect(rotatingPick(dishes, "")).toBeNull();
  });
});
