import { describe, expect, it } from "vitest";
import { db } from "@/db";
import type { EditorialList } from "@/lib/editorial";
import { checkListsAgainstDb } from "@/lib/editorial/check";
import { getEditorialList, getEditorialLists, resolveEditorialLists } from "./editorial";

// Data: test/integration/fixture.ts. Fixture short ids aren't derived from a source, which
// only the file check (parseList) cares about, so these lists are built directly.
const pick = (id: string, name: string, note?: string) => ({
  id,
  source: `test:${id}`,
  name,
  ...(note ? { note } : {}),
});

const lists: EditorialList[] = [
  {
    slug: "auckland-picks",
    title: "Auckland picks",
    country: "nz",
    city: "auckland",
    blurb: "Test list.",
    places: [
      pick("pizzapl", "Pizza Place", "Get the margherita."),
      pick("nope0000", "Gone Cafe"), // not in the database
      pick("closedsu", "Closed Sushi"), // closed
      pick("wgtnrmn", "Wellington Ramen"), // another city
      pick("ramenya", "Ramen Yah"), // renamed since the list was written
    ],
  },
  {
    slug: "all-missing",
    title: "All missing",
    country: "nz",
    city: "auckland",
    blurb: "Every pick is gone.",
    places: [pick("nope0001", "Gone")],
  },
  {
    slug: "wellington-picks",
    title: "Wellington picks",
    country: "nz",
    city: "wellington",
    blurb: "Another city.",
    places: [pick("wgtnrmn", "Wellington Ramen")],
  },
];

describe("resolveEditorialLists", () => {
  it("returns the city's lists in order, with current names, leaving out picks it can't show", async () => {
    expect(await resolveEditorialLists(lists, "nz", "auckland")).toEqual([
      {
        slug: "auckland-picks",
        title: "Auckland picks",
        blurb: "Test list.",
        places: [
          {
            shortId: "pizzapl",
            slug: "pizzapl",
            name: "Pizza Place",
            suburb: "Mt Eden",
            score: 3.9,
            note: "Get the margherita.",
          },
          {
            shortId: "ramenya",
            slug: "ramenya",
            name: "Ramen Ya",
            suburb: "Ponsonby",
            score: 4.5,
            note: null,
          },
        ],
      },
    ]);
  });

  it("returns nothing for a city without lists", async () => {
    expect(await resolveEditorialLists(lists, "nz", "christchurch")).toEqual([]);
  });

  it("shows none of the repo's lists against the fixture, whose places they don't name", async () => {
    expect(await getEditorialLists("nz", "auckland")).toEqual([]);
  });
});

describe("checkListsAgainstDb", () => {
  it("reports missing, closed and misplaced picks as errors and renames as warnings", async () => {
    const { errors, warnings, valid, placeIds } = await checkListsAgainstDb(db(), lists);
    expect(errors).toEqual([
      "auckland-picks: nope0000 (Gone Cafe) is not in the database",
      "auckland-picks: closedsu (Closed Sushi) is closed",
      "auckland-picks: wgtnrmn (Wellington Ramen) is in nz/wellington, not nz/auckland",
      "all-missing: nope0001 (Gone) is not in the database",
    ]);
    expect(warnings).toEqual(['auckland-picks: ramenya (Ramen Yah) is now called "Ramen Ya"']);
    expect(valid.map((l) => [l.slug, l.places.map((p) => p.id)])).toEqual([
      ["auckland-picks", ["pizzapl", "ramenya"]],
      ["all-missing", []],
      ["wellington-picks", ["wgtnrmn"]],
    ]);
    expect([...placeIds.keys()].sort()).toEqual(["pizzapl", "ramenya", "wgtnrmn"]);
  });

  it("passes a list whose picks are all fine", async () => {
    const { errors, warnings } = await checkListsAgainstDb(db(), [lists[2]]);
    expect({ errors, warnings }).toEqual({ errors: [], warnings: [] });
  });
});

describe("getEditorialList", () => {
  it("is null for a list the city doesn't have, or whose places are all missing", async () => {
    // The bundled lists name real places, which the fixture doesn't have.
    expect(await getEditorialList("nz", "auckland", "auckland-ramen")).toBeNull();
    expect(await getEditorialList("nz", "auckland", "no-such-list")).toBeNull();
  });
});
