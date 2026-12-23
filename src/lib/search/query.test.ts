import { describe, expect, it } from "vitest";
import { cleanQuery, MAX_QUERY_LENGTH, prefixTsQuery } from "./query";

describe("cleanQuery", () => {
  it("keeps letters with macrons, digits, apostrophes, hyphens and ampersands", () => {
    expect(cleanQuery("  Māngere  ")).toBe("Māngere");
    expect(cleanQuery("Bob's fish & chips")).toBe("Bob's fish & chips");
    expect(cleanQuery("k-pop 24/7")).toBe("k-pop 24 7");
  });

  it("removes LIKE wildcards, tsquery operators and other symbols", () => {
    expect(cleanQuery("ra%me_n")).toBe("ra me n");
    expect(cleanQuery("ramen:* | !sushi (x) <-> y")).toBe("ramen sushi x - y");
    expect(cleanQuery("\\ramen'; drop table place; --")).toBe("ramen' drop table place --");
  });

  it("collapses whitespace and caps the length", () => {
    expect(cleanQuery("ramen\t\n  ya")).toBe("ramen ya");
    expect(cleanQuery("a".repeat(500))).toHaveLength(MAX_QUERY_LENGTH);
  });

  it("composes a decomposed macron so it matches the stored name", () => {
    expect(cleanQuery("Ma\u0304ngere")).toBe("Māngere");
  });

  it("returns an empty string for anything that is not text", () => {
    expect(cleanQuery(undefined)).toBe("");
    expect(cleanQuery(["ramen"])).toBe("");
    expect(cleanQuery("%%%")).toBe("");
  });
});

describe("prefixTsQuery", () => {
  it("makes every word a prefix match, lower-cased", () => {
    expect(prefixTsQuery("Ramen Ya")).toBe("ramen:* & ya:*");
  });

  it("splits on apostrophes, hyphens and ampersands", () => {
    expect(prefixTsQuery("Bob's fish & chips")).toBe("bob:* & s:* & fish:* & chips:*");
    expect(prefixTsQuery("k-pop")).toBe("k:* & pop:*");
  });

  it("keeps macrons for search_norm to remove in the database", () => {
    expect(prefixTsQuery("Māngere")).toBe("māngere:*");
  });

  it("is null when there are no words", () => {
    expect(prefixTsQuery("")).toBeNull();
    expect(prefixTsQuery("- & '")).toBeNull();
  });

  it("uses at most eight words", () => {
    expect(prefixTsQuery("a b c d e f g h i j")?.split(" & ")).toHaveLength(8);
  });
});
