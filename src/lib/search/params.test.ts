import { describe, expect, it } from "vitest";
import { parseSearchPageParams, parseSuggestParams } from "./params";

const parse = (qs: string) => parseSuggestParams(new URLSearchParams(qs));

describe("parseSuggestParams", () => {
  it("accepts a live city and cleans the text", () => {
    expect(parse("country=nz&city=auckland&q=ram%25en_")).toEqual({
      ok: true,
      q: "ram en",
      city: { country: "nz", city: "auckland" },
    });
  });

  it("normalises the case of the country and city", () => {
    expect(parse("country=NZ&city=Auckland&q=ramen")).toMatchObject({
      ok: true,
      city: { country: "nz", city: "auckland" },
    });
  });

  it("treats a missing query as empty", () => {
    expect(parse("country=nz&city=auckland")).toMatchObject({ ok: true, q: "" });
  });

  it("needs a country and a city", () => {
    expect(parse("q=ramen")).toMatchObject({ ok: false, status: 400 });
    expect(parse("country=nz&q=ramen")).toMatchObject({ ok: false, status: 400 });
  });

  it("refuses unknown cities and cities that are not live yet", () => {
    expect(parse("country=au&city=sydney&q=ramen")).toMatchObject({ ok: false, status: 404 });
    expect(parse("country=nz&city=atlantis&q=ramen")).toMatchObject({ ok: false, status: 404 });
    // In the config but not live (M1-14 turns it on).
    expect(parse("country=nz&city=dunedin&q=ramen")).toMatchObject({ ok: false, status: 404 });
  });
});

describe("parseSearchPageParams", () => {
  const auckland = { country: "nz", city: "auckland" };

  it("reads the text, the city and every filter", () => {
    expect(
      parseSearchPageParams({
        q: "ramen_",
        country: "NZ",
        city: "Wellington",
        cuisine: "japanese",
        dish: "ramen",
        suburb: "te-aro",
        open: "1",
        page: "2",
      }),
    ).toEqual({
      ok: true,
      state: {
        q: "ramen",
        city: { country: "nz", city: "wellington" },
        cuisine: "japanese",
        dish: "ramen",
        suburb: "te-aro",
        openNow: true,
        page: 2,
      },
    });
  });

  it("uses the default city when none is given", () => {
    expect(parseSearchPageParams({ q: "ramen" })).toMatchObject({
      ok: true,
      state: { city: auckland, page: 1 },
    });
  });

  it("refuses unknown cities, cities that are not live, and half a city", () => {
    expect(parseSearchPageParams({ country: "nz", city: "atlantis" })).toEqual({ ok: false });
    expect(parseSearchPageParams({ country: "nz", city: "dunedin" })).toEqual({ ok: false });
    expect(parseSearchPageParams({ country: "au", city: "sydney" })).toEqual({ ok: false });
    expect(parseSearchPageParams({ city: "auckland" })).toEqual({ ok: false });
  });

  it("drops filters that aren't slugs and reads only open=1 as open now", () => {
    const r = parseSearchPageParams({ cuisine: "Japanese!", dish: "", suburb: "a/b", open: "yes" });
    expect(r).toMatchObject({ ok: true, state: { openNow: false } });
    if (r.ok)
      expect([r.state.cuisine, r.state.dish, r.state.suburb]).toEqual([undefined, undefined, undefined]);
  });

  it("treats a bad or huge page number as page 1", () => {
    for (const page of ["0", "-1", "1.5", "abc", "501", ""])
      expect(parseSearchPageParams({ page })).toMatchObject({ ok: true, state: { page: 1 } });
    expect(parseSearchPageParams({ page: "500" })).toMatchObject({ ok: true, state: { page: 500 } });
  });

  it("takes the first of repeated keys", () => {
    expect(parseSearchPageParams({ q: ["pizza", "ramen"], open: ["1", "0"] })).toMatchObject({
      ok: true,
      state: { q: "pizza", openNow: true },
    });
  });
});
