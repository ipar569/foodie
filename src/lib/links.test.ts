import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  cityHref,
  cuisineHref,
  dishHref,
  listHref,
  listsHref,
  newOpeningsHref,
  parsePlaceParam,
  placeHref,
  searchHref,
  suburbHref,
} from "./links";

const auckland = { country: "nz", city: "auckland" };

describe("links", () => {
  it("builds city, dish, cuisine and suburb links", () => {
    expect(cityHref(auckland)).toBe("/nz/auckland");
    expect(dishHref(auckland, "ramen")).toBe("/nz/auckland/dish/ramen");
    expect(cuisineHref(auckland, "japanese")).toBe("/nz/auckland/cuisine/japanese");
    expect(suburbHref(auckland, "mt-eden")).toBe("/nz/auckland/mt-eden");
  });

  it("builds a city's new openings and editorial list links", () => {
    expect(newOpeningsHref(auckland)).toBe("/nz/auckland/new");
    expect(listsHref(auckland)).toBe("/nz/auckland/lists");
    expect(listHref(auckland, "auckland-ramen")).toBe("/nz/auckland/lists/auckland-ramen");
  });

  it("builds place links from slug and short id, or the id alone", () => {
    expect(placeHref({ slug: "ramen-ya", shortId: "ab12" })).toBe("/place/ramen-ya-ab12");
    expect(placeHref({ slug: "", shortId: "ab12" })).toBe("/place/ab12");
  });

  it("reads the short id after the last hyphen of a place link", () => {
    expect(parsePlaceParam("ramen-ya-ab12")).toEqual({ slug: "ramen-ya", shortId: "ab12" });
    expect(parsePlaceParam("ab12")).toEqual({ slug: "", shortId: "ab12" });
    expect(parsePlaceParam("Ramen-Ya-AB12")).toEqual({ slug: "ramen-ya", shortId: "ab12" });
  });

  it("round-trips placeHref", () => {
    const p = { slug: "fish-and-chips-co", shortId: "0x9k2a1b" };
    expect(parsePlaceParam(placeHref(p).slice("/place/".length))).toEqual(p);
  });

  it("rejects place links without a usable short id", () => {
    expect(parsePlaceParam("")).toBeNull();
    expect(parsePlaceParam("ramen-ya-")).toBeNull();
    expect(parsePlaceParam("ramen-ya-ab_12")).toBeNull();
    expect(parsePlaceParam("x-" + "a".repeat(17))).toBeNull();
    expect(parsePlaceParam("%E0%A4%A")).toBeNull();
  });

  it("makes full URLs from NEXT_PUBLIC_SITE_URL", () => {
    const before = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://foodie.example";
    try {
      expect(absoluteUrl("/place/ramen-ya-ab12")).toBe("https://foodie.example/place/ramen-ya-ab12");
    } finally {
      if (before === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = before;
    }
  });

  it("encodes the search text", () => {
    expect(searchHref(auckland, "fish & chips")).toBe("/search?q=fish+%26+chips&country=nz&city=auckland");
  });

  it("adds the filters that are set, and the page from 2", () => {
    expect(
      searchHref(auckland, "ramen", {
        cuisine: "japanese",
        dish: "ramen",
        suburb: "ponsonby",
        openNow: true,
        page: 3,
      }),
    ).toBe(
      "/search?q=ramen&country=nz&city=auckland&cuisine=japanese&dish=ramen&suburb=ponsonby&open=1&page=3",
    );
    expect(searchHref(auckland, "", { openNow: false, page: 1, cuisine: undefined })).toBe(
      "/search?q=&country=nz&city=auckland",
    );
  });
});
