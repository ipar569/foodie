import { describe, expect, it } from "vitest";
import { cityHref, cuisineHref, dishHref, placeHref, searchHref, suburbHref } from "./links";

const auckland = { country: "nz", city: "auckland" };

describe("links", () => {
  it("builds city, dish, cuisine and suburb links", () => {
    expect(cityHref(auckland)).toBe("/nz/auckland");
    expect(dishHref(auckland, "ramen")).toBe("/nz/auckland?dish=ramen");
    expect(cuisineHref(auckland, "japanese")).toBe("/nz/auckland?cuisine=japanese");
    expect(suburbHref(auckland, "mt-eden")).toBe("/nz/auckland/mt-eden");
  });

  it("builds place links from slug and short id, or the id alone", () => {
    expect(placeHref({ slug: "ramen-ya", shortId: "ab12" })).toBe("/place/ramen-ya-ab12");
    expect(placeHref({ slug: "", shortId: "ab12" })).toBe("/place/ab12");
  });

  it("encodes the search text", () => {
    expect(searchHref(auckland, "fish & chips")).toBe("/search?q=fish+%26+chips&country=nz&city=auckland");
  });
});
