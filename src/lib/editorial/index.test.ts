import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shortIdFor } from "@/lib/osm/normalise";
import { editorialRanks, listsForCity, loadLists, parseList, type EditorialList } from ".";
import { EDITORIAL_LISTS, LIST_FILES } from "./lists";

const place = (osm: string, name = "A place") => ({
  id: shortIdFor(`osm:${osm}`),
  source: `osm:${osm}`,
  name,
});

const valid = () => ({
  slug: "test-list",
  title: "Test list",
  country: "nz",
  city: "auckland",
  blurb: "A list for tests.",
  places: [place("node/1", "One"), place("node/2", "Two")],
});

const problemsFor = (raw: unknown, file = "test-list.json") => {
  try {
    parseList(file, raw);
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};

describe("content/lists", () => {
  it("registers every list file in src/lib/editorial/lists.ts", () => {
    const files = readdirSync("content/lists").filter((f) => f.endsWith(".json"));
    expect(Object.keys(LIST_FILES).sort()).toEqual(files.sort());
  });

  it("has at least two Auckland lists, all valid", () => {
    expect(listsForCity(EDITORIAL_LISTS, "nz", "auckland").length).toBeGreaterThanOrEqual(2);
  });
});

describe("parseList", () => {
  it("accepts a valid list", () => {
    expect(parseList("test-list.json", valid())).toEqual(valid());
  });

  it("keeps an optional note", () => {
    const raw = { ...valid(), places: [{ ...place("node/1"), note: "The original." }] };
    expect(parseList("test-list.json", raw).places[0].note).toBe("The original.");
  });

  it("rejects a place id that does not match its source (a typo)", () => {
    const raw = valid();
    raw.places[0] = { ...raw.places[0], id: raw.places[1].id };
    expect(problemsFor(raw)).toMatch(/places\[0\]\.id .* does not match its source "osm:node\/1"/);
  });

  it("rejects a malformed place id", () => {
    const raw = valid();
    raw.places[0] = { ...raw.places[0], id: "NOT-AN-ID" };
    expect(problemsFor(raw)).toMatch(/is not a place id/);
  });

  it("rejects the same place twice", () => {
    const raw = { ...valid(), places: [place("node/1"), place("node/1")] };
    expect(problemsFor(raw)).toMatch(/listed twice/);
  });

  it("rejects a city that is not configured", () => {
    expect(problemsFor({ ...valid(), city: "atlantis" })).toMatch(
      /"nz\/atlantis" is not in src\/config\/regions\.ts/,
    );
  });

  it("rejects a slug that does not match the file name", () => {
    expect(problemsFor(valid(), "other.json")).toMatch(/must match the file name/);
  });

  it("rejects unknown fields, so a misspelt field is not silently ignored", () => {
    expect(problemsFor({ ...valid(), blrb: "typo" })).toMatch(/unknown field "blrb"/);
  });

  it("rejects missing text and empty places, listing every problem", () => {
    const message = problemsFor({ ...valid(), title: "", blurb: undefined, places: [] });
    expect(message).toMatch(/title must be a non-empty string/);
    expect(message).toMatch(/blurb must be a non-empty string/);
    expect(message).toMatch(/places must be a non-empty array/);
  });

  it("rejects a blurb that is too long", () => {
    expect(problemsFor({ ...valid(), blurb: "x".repeat(301) })).toMatch(/blurb is longer than 300/);
  });

  it("rejects something that is not an object", () => {
    expect(problemsFor([])).toMatch(/must be a JSON object/);
  });
});

describe("loadLists", () => {
  it("names the file with the problem", () => {
    expect(() => loadLists({ "ok.json": { ...valid(), slug: "ok" }, "bad.json": {} })).toThrow(/^bad\.json:/);
  });
});

describe("editorialRanks", () => {
  const list = (slug: string, ids: string[]): EditorialList => ({
    slug,
    title: slug,
    country: "nz",
    city: "auckland",
    blurb: "",
    places: ids.map((id) => ({ id, source: "", name: id })),
  });

  it("gives each place its best position across lists", () => {
    const ranks = editorialRanks([list("a", ["p1", "p2", "p3"]), list("b", ["p3", "p4"])]);
    expect(Object.fromEntries(ranks)).toEqual({ p1: 1, p2: 2, p3: 1, p4: 2 });
  });

  it("is empty with no lists", () => {
    expect(editorialRanks([]).size).toBe(0);
  });
});
