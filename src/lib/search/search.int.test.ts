import { describe, expect, it } from "vitest";
import { search, suggest } from ".";

// Data: test/integration/fixture.ts
const auckland = { country: "nz", city: "auckland" };
const wellington = { country: "nz", city: "wellington" };

const names = (items: { name: string }[]) => items.map((i) => i.name);

describe("suggest", () => {
  it("tolerates typos", async () => {
    expect(names((await suggest("ramne", auckland)).dishes)).toEqual(["Ramen"]);
  });

  it("matches partial words across every group", async () => {
    const s = await suggest("ram", auckland);
    expect(names(s.dishes)).toEqual(["Ramen"]);
    expect(s.places).toEqual([{ shortId: "ramenya", slug: "ramenya", name: "Ramen Ya", suburb: "Ponsonby" }]);
    expect(names((await suggest("ponson", auckland)).suburbs)).toEqual(["Ponsonby"]);
    expect(names((await suggest("jap", auckland)).cuisines)).toEqual(["Japanese"]);
  });

  it("ignores macrons and case in both directions", async () => {
    for (const q of ["Mangere", "māngere", "MĀNGERE"]) {
      expect(names((await suggest(q, auckland)).suburbs)).toEqual(["Māngere"]);
    }
    for (const q of ["koura", "Kōura"]) {
      expect(names((await suggest(q, wellington)).places)).toEqual(["Kōura Kitchen"]);
    }
  });

  it("matches words in any order and dish aliases", async () => {
    expect(names((await suggest("ya ramen", auckland)).places)).toEqual(["Ramen Ya"]);
    expect(names((await suggest("tonkotsu", auckland)).dishes)).toEqual(["Ramen"]);
  });

  it("only suggests what the city has", async () => {
    expect((await suggest("pizza", wellington)).dishes).toEqual([]);
    expect((await suggest("ponsonby", wellington)).suburbs).toEqual([]);
    // Closed Sushi is Japanese but closed; Wellington's Japanese place is in another city.
    expect((await suggest("sushi", auckland)).places).toEqual([]);
  });

  it("keeps venue types out of cuisines", async () => {
    const s = await suggest("cafe", auckland);
    expect(s.cuisines).toEqual([]);
    expect(names(s.places)).toEqual(["Corner Cafe"]);
  });

  // unaccent turns these into an apostrophe or nothing ("ŉ" → "'n"); they must not break the tsquery.
  it("copes with letters that unaccent turns into punctuation", async () => {
    for (const q of ["\u0149", "\u02bca", "ab \u0304", "ramen \u02bc", "a b c d e f g h i j k ramen"]) {
      await expect(suggest(q, auckland)).resolves.toBeDefined();
      await expect(search(q, auckland)).resolves.toBeDefined();
    }
    expect(names((await suggest("ramen \u02bc", auckland)).dishes)).toEqual(["Ramen"]);
  });

  it("returns nothing for one letter or symbols only", async () => {
    const none = { dishes: [], cuisines: [], suburbs: [], places: [] };
    expect(await suggest("r", auckland)).toEqual(none);
    expect(await suggest("%_'", auckland)).toEqual(none);
  });
});

describe("search", () => {
  it("finds places by a dish they serve, with typos", async () => {
    const r = await search("ramne", auckland);
    expect(names(r.rows)).toEqual(["Ramen Ya"]);
    expect(r.total).toBe(1);
  });

  it("finds places by cuisine and by name", async () => {
    expect(names((await search("japanese", auckland)).rows)).toEqual(["Ramen Ya"]);
    expect(names((await search("corner", auckland)).rows)).toEqual(["Corner Cafe"]);
    expect(names((await search("Koura", wellington)).rows)).toEqual(["Kōura Kitchen"]);
  });

  it("returns the full place row", async () => {
    const [row] = (await search("ramen", auckland)).rows;
    expect(row).toEqual({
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
  });

  it("with no text, lists every open place in the city by score, then name", async () => {
    const r = await search("", auckland);
    expect(names(r.rows)).toEqual(["Ramen Ya", "Pizza Place", "Aardvark Eats", "Corner Cafe"]);
    expect(r.total).toBe(4);
  });

  it("narrows by cuisine, dish and suburb filters", async () => {
    expect(names((await search("", { ...auckland, cuisine: "italian" })).rows)).toEqual(["Pizza Place"]);
    expect(names((await search("", { ...auckland, dish: "ramen" })).rows)).toEqual(["Ramen Ya"]);
    expect(names((await search("", { ...auckland, suburb: "ponsonby" })).rows)).toEqual(["Ramen Ya"]);
    expect((await search("pizza", { ...auckland, suburb: "ponsonby" })).rows).toEqual([]);
  });

  it("narrows to places open at a local time", async () => {
    // Corner Cafe is the only Auckland place with hours: Mo-Fr 07:00-15:00.
    const monday10am = { day: 0, minute: 600 };
    expect(names((await search("", { ...auckland, openAt: monday10am })).rows)).toEqual(["Corner Cafe"]);
    expect(names((await search("cafe", { ...auckland, openAt: monday10am })).rows)).toEqual(["Corner Cafe"]);
    expect((await search("", { ...auckland, openAt: { day: 0, minute: 900 } })).total).toBe(0);
    expect((await search("", { ...auckland, openAt: { day: 6, minute: 600 } })).total).toBe(0);
  });

  it("keeps the total on a page past the end", async () => {
    expect(await search("", { ...auckland, page: 2 })).toEqual({ rows: [], total: 4, page: 2 });
  });

  it("treats a bad page number as page 1", async () => {
    expect((await search("", { ...auckland, page: -3 })).page).toBe(1);
    expect((await search("", { ...auckland, page: Number.NaN })).page).toBe(1);
    expect((await search("", { ...auckland, page: Infinity })).page).toBe(1);
    expect((await search("", { ...auckland, page: 1e9 })).page).toBe(500);
  });
});
