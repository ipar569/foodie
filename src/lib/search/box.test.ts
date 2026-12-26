import { describe, expect, it } from "vitest";
import { moveActive, resultsMessage, toGroups } from "./box";
import { canSuggest } from "./query";

const auckland = { country: "nz", city: "auckland" };
const none = { dishes: [], cuisines: [], suburbs: [], places: [] };

describe("toGroups", () => {
  it("orders groups dishes, places, cuisines, suburbs and numbers options across them", () => {
    const groups = toGroups(
      {
        dishes: [{ slug: "ramen", name: "Ramen" }],
        cuisines: [{ slug: "japanese", name: "Japanese" }],
        suburbs: [{ slug: "ponsonby", name: "Ponsonby" }],
        places: [
          { shortId: "ramenya", slug: "ramen-ya", name: "Ramen Ya", suburb: "Ponsonby" },
          { shortId: "x1", slug: "ramen-bar", name: "Ramen Bar", suburb: null },
        ],
      },
      auckland,
    );
    expect(groups.map((g) => g.label)).toEqual(["Dishes", "Places", "Cuisines", "Suburbs"]);
    expect(groups.flatMap((g) => g.options)).toEqual([
      { kind: "dish", label: "Ramen", detail: null, href: "/nz/auckland/dish/ramen", index: 0 },
      { kind: "place", label: "Ramen Ya", detail: "Ponsonby", href: "/place/ramen-ya-ramenya", index: 1 },
      { kind: "place", label: "Ramen Bar", detail: null, href: "/place/ramen-bar-x1", index: 2 },
      { kind: "cuisine", label: "Japanese", detail: null, href: "/nz/auckland/cuisine/japanese", index: 3 },
      { kind: "suburb", label: "Ponsonby", detail: null, href: "/nz/auckland/ponsonby", index: 4 },
    ]);
  });

  it("leaves out empty groups", () => {
    expect(toGroups(none, auckland)).toEqual([]);
    const groups = toGroups({ ...none, suburbs: [{ slug: "mangere", name: "Māngere" }] }, auckland);
    expect(groups).toEqual([
      {
        kind: "suburb",
        label: "Suburbs",
        options: [{ kind: "suburb", label: "Māngere", detail: null, href: "/nz/auckland/mangere", index: 0 }],
      },
    ]);
  });
});

describe("moveActive", () => {
  it("goes down from nothing to the first option and wraps at the end", () => {
    expect(moveActive(-1, "ArrowDown", 3)).toBe(0);
    expect(moveActive(0, "ArrowDown", 3)).toBe(1);
    expect(moveActive(2, "ArrowDown", 3)).toBe(0);
  });

  it("goes up from nothing to the last option and wraps at the start", () => {
    expect(moveActive(-1, "ArrowUp", 3)).toBe(2);
    expect(moveActive(2, "ArrowUp", 3)).toBe(1);
    expect(moveActive(0, "ArrowUp", 3)).toBe(2);
  });

  it("highlights nothing when there are no options", () => {
    expect(moveActive(-1, "ArrowDown", 0)).toBe(-1);
    expect(moveActive(4, "ArrowUp", 0)).toBe(-1);
  });

  it("recovers when the list shrank under the highlight", () => {
    expect(moveActive(7, "ArrowDown", 3)).toBe(0);
    expect(moveActive(7, "ArrowUp", 3)).toBe(2);
  });
});

describe("canSuggest", () => {
  it("needs two letters or digits", () => {
    expect(canSuggest("r")).toBe(false);
    expect(canSuggest("' -")).toBe(false);
    expect(canSuggest("ra")).toBe(true);
    expect(canSuggest("ā1")).toBe(true);
  });
});

describe("resultsMessage", () => {
  it("counts suggestions for screen readers", () => {
    expect(resultsMessage(0)).toBe("No suggestions");
    expect(resultsMessage(1)).toMatch(/^1 suggestion,/);
    expect(resultsMessage(5)).toMatch(/^5 suggestions,/);
  });
});
