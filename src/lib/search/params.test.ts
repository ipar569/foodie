import { describe, expect, it } from "vitest";
import { parseSuggestParams } from "./params";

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
    expect(parse("country=NZ&city=Auckland&q=ramen")).toMatchObject({ ok: true, city: { country: "nz", city: "auckland" } });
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
