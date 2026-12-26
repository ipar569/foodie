import { describe, expect, it } from "vitest";
import {
  browseDescription,
  browseHeading,
  browsePath,
  browseTitle,
  pageParam,
  type BrowseTarget,
} from "./browse";

const akl = { country: "nz", city: "auckland" };
const city: BrowseTarget = { kind: "city" };
const suburb: BrowseTarget = { kind: "suburb", slug: "ponsonby", name: "Ponsonby" };
const cuisine: BrowseTarget = { kind: "cuisine", slug: "japanese", name: "Japanese" };
const dish: BrowseTarget = { kind: "dish", slug: "ramen", name: "Ramen" };

describe("browsePath", () => {
  it("gives each page its own path, with ?page= only after the first page", () => {
    expect(browsePath(akl, city)).toBe("/nz/auckland");
    expect(browsePath(akl, suburb)).toBe("/nz/auckland/ponsonby");
    expect(browsePath(akl, cuisine, 1)).toBe("/nz/auckland/cuisine/japanese");
    expect(browsePath(akl, dish, 3)).toBe("/nz/auckland/dish/ramen?page=3");
  });
});

describe("browseHeading and browseTitle", () => {
  it("names the place, cuisine or dish and the city", () => {
    expect(browseHeading("Auckland", city)).toBe("Best food in Auckland");
    expect(browseHeading("Auckland", suburb)).toBe("Best food in Ponsonby, Auckland");
    expect(browseHeading("Auckland", cuisine)).toBe("Best Japanese food in Auckland");
    expect(browseHeading("Auckland", dish)).toBe("Best Ramen in Auckland");
  });

  it("makes each title different, including later pages", () => {
    const titles = [city, suburb, cuisine, dish].flatMap((t) => [
      browseTitle("Auckland", t),
      browseTitle("Auckland", t, 2),
    ]);
    expect(new Set(titles).size).toBe(titles.length);
    expect(browseTitle("Auckland", city)).toBe("Best food in Auckland: top places & dishes | Foodie");
    expect(browseTitle("Auckland", dish, 2)).toBe(
      "Best Ramen in Auckland: where to eat it (page 2) | Foodie",
    );
  });
});

describe("browseDescription", () => {
  it("counts the places in the page's locale", () => {
    expect(browseDescription("Auckland", city, 1234, "en-NZ")).toBe(
      "The best places to eat in Auckland, ranked: 1,234 places with cuisines, dishes, opening hours and maps.",
    );
    expect(browseDescription("Auckland", dish, 1)).toBe(
      "Where to get Ramen in Auckland: 1 place, ranked, with opening hours and maps.",
    );
    expect(browseDescription("Auckland", suburb, 2)).toContain("Ponsonby, Auckland: 2 places");
    expect(browseDescription("Auckland", cuisine, 2)).toContain("best Japanese food in Auckland");
  });
});

describe("pageParam", () => {
  it("accepts whole numbers from 1 and falls back to 1", () => {
    expect(pageParam("3")).toBe(3);
    expect(pageParam(undefined)).toBe(1);
    expect(pageParam("0")).toBe(1);
    expect(pageParam("-2")).toBe(1);
    expect(pageParam("2.5")).toBe(1);
    expect(pageParam(["2"])).toBe(1);
    expect(pageParam("99999999")).toBe(1);
  });
});
